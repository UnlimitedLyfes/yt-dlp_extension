const { spawn, ChildProcess } = require("node:child_process");
const os = require("os");
const path = require("path");
const fs = require("fs");
const treeKill = require("tree-kill");

// console.log rewrite to write to file
var util = require("util");
var log_file = fs.createWriteStream(__dirname + "/debug.log", { flags: "w" });
console.log = function (d) {
  log_file.write(util.format(d) + "\n");
};

const processesArray = [];
let buffer = Buffer.alloc(0);


process.stdin.on("readable", () => {
  let chunk;
  while ((chunk = process.stdin.read()) !== null) {
    buffer = Buffer.concat([buffer, chunk]);

    while (buffer.length >= 4) {
      const msgLength = buffer.readUInt32LE(0);

      if (buffer.length >= msgLength + 4) {
        const msgBuf = buffer.subarray(4, 4 + msgLength);
        buffer = buffer.subarray(4 + msgLength); // remove processed

        const message = JSON.parse(msgBuf.toString());
        console.log('Message:' + message.messageArray.join(" "))
        handleMessage(message);
      } else {
        break; // wait for more data
      }
    }
  }
});

function handleMessage(messageObj) {
  const command = messageObj.messageArray[0];
  const args = messageObj.messageArray.slice(1); // take only index 1+
  switch(command){
    case 'YTDLP':
      handleYTDLP(args)
      sendMessage({ type: 'DOWNLOADSTARTED', message: args });
      return;

    case 'KILL':
      console.log("KILLING CHILDREN");
      killAllChildren();
      sendMessage({ type: 'KILL', message: "Killed all children"});
      return;

    default:
      sendMessage({ type: 'ERROR', message: "Invalid Command" })
      return;
  }
}

function handleYTDLP(ytdlpArguments){
  const defaultDownloadsPath = path.join(os.homedir(), "Downloads");
  if (ytdlpArguments[0] !== "-P") // use default downloads path if no path provided
  ytdlpArguments.splice(0, 0, "-P", defaultDownloadsPath);
  console.log("Executing command: " + "yt-dlp " + ytdlpArguments.join(" "));
  executeCommand("yt-dlp", ytdlpArguments);
}

function killAllChildren() {
  processesArray.forEach((proc, idx) => {
  treeKill(proc.pid, 'SIGINT', (err) => {
    if(err)
      console.log(`Failed to kill process PID: ${proc.pid} - ${err.message}`);
    else
      console.log(`Killed process PID: ${proc.pid}`);
  });
  });
  processesArray.length = 0; // Clear the array
}

function sendMessage(msg) {
  const response = Buffer.from(JSON.stringify(msg), "utf-8");
  
  var header = Buffer.alloc(4);
  header.writeUInt32LE(response.length, 0);

  process.stdout.write(header);
  process.stdout.write(response);
}

function executeCommand(command, arguments) {
  
  const processesArrayLength = processesArray.push(spawn(command, arguments));
  const thisProcess = processesArray[processesArrayLength-1]

  thisProcess.stdout.on("data", (data) => {
    console.log(`stdout: ${data}`);
  });

  thisProcess.stderr.on("data", (data) => {
    console.error(`stderr: ${data}`);
  });

  thisProcess.on("close", (code) => {
    console.log(`child process exited with code ${code}`);
    const idx = processesArray.indexOf(thisProcess);
    if(idx !== -1) processesArray.splice(idx, 1);
  });
}
