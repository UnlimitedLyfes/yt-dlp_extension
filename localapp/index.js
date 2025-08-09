// process.stdin.on("readable", () => {
//   const chunk = process.stdin.read(4);
//   const msgLength = chunk.readUInt32LE(0);

//   chunk = process.stdin.read(msgLength);

//   const message = JSON.parse(chunk.toString());

//   const arguments = message.text;
//   const command = spawn("yt-dlp", arguments);
// });

// const arguments = passedMessage.split(' ');

const { spawn } = require("node:child_process");
const os = require("os");
const path = require("path");
const fs = require("fs");
const { exitCode } = require("node:process");

        // console.log rewrite to write to file
        var util = require("util");
        var log_file = fs.createWriteStream(__dirname + "/debug.log", { flags: "w" });
        console.log = function (d) {
          log_file.write(util.format(d) + "\n");
        };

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
        console.error('Message: ', message)
        handleMessage(message);
      } else {
        break; // wait for more data
      }
    }
  }
});

function handleMessage(argumentsObj) {
  const defaultDownloadsPath = path.join(os.homedir(), "Downloads");
  const completedArgs = argumentsObj.argumentsArray;
  if(completedArgs[0] !== '-P') // use default downloads path if no path provided
    completedArgs.splice(0, 0, "-P", defaultDownloadsPath)
  console.log("Executing command: " + "yt-dlp " + completedArgs.join(" "));
  executeCommand("yt-dlp", completedArgs);

  sendResponse({ completedArgs });
}

function sendResponse(msg) {
  const response = Buffer.from(JSON.stringify(msg), "utf-8");
  
  var header = Buffer.alloc(4);
  header.writeUInt32LE(response.length, 0);

  process.stdout.write(header);
  process.stdout.write(response);
}

function executeCommand(command, arguments) {
  
  const exec = spawn(command, arguments);
  
  exec.stdout.on("data", (data) => {
    console.log(`stdout: ${data}`);
  });

  exec.stderr.on("data", (data) => {
    console.error(`stderr: ${data}`);
  });

  exec.on("close", (code) => {
    console.log(`child process exited with code ${code}`);
  });
}
