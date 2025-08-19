// IMPORTS ---------------------------------------------------------------------

const { spawn, ChildProcess, execSync } = require("node:child_process");
const os = require("os");
const path = require("path");
const fs = require("fs");
const treeKill = require("tree-kill");
const { argv0 } = require("node:process");

// LOGGING ---------------------------------------------------------------------

// console.log rewrite to write to file
const util = require("util");
const log_file = fs.createWriteStream(__dirname + "/debug.log", { flags: "w" });
console.log = function (d) {
  log_file.write(util.format(d) + "\n");
};

//Error loggings
process.on("uncaughtException", (err) => {
  console.log(`UNCAUGHT: ${err.stack}\n`);
});
process.on("unhandledRejection", (err) => {
  console.log(`UNHANDLED REJECTION: ${err}\n`);
});

// MAIN --------------------------------------------------------------------

console.log("CURRENT PROCESS PID: " + process.pid)

process.stdin.on("readable", () => {
  isDone = false;
  const messages = readIncomingMessages();
  messages.forEach(message => {
    console.log("Message: " + message.messageArray.join(" "));
    handleMessage(message);
  })
});

// FUNCTIONS ---------------------------------------------------------------

function readIncomingMessages(){
  const messages = [];
  let buffer = Buffer.alloc(0);
  let chunk;

  while ((chunk = process.stdin.read()) !== null) {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const msgLength = buffer.readUInt32LE(0); // Reading from buffers doesnt consume them unlike streams
      if (buffer.length >= msgLength + 4) {
        const msgBuf = buffer.subarray(4, 4 + msgLength); // contains message body
        buffer = buffer.subarray(4 + msgLength); // remove processed message (header+body) for the next message processing
        messages.push(JSON.parse(msgBuf.toString()));
      } else {
        break; // wait for more data
      }
    }
  }
  return messages;
}


function handleMessage(messageObj) {
  const command = messageObj.messageArray[0];
  const args = messageObj.messageArray.slice(1); // take only index 1+
  switch(command){
    case 'YTDLP':
      handleYTDLPDownload(args)
      sendMessage({ type: 'DOWNLOAD_STARTED', message: args });
      return;

    case 'KILL':
      console.log("KILLING CHILDREN");
      killAllChildren();
      sendMessage({ type: 'KILL', message: "Killed all children"});
      return;

    case 'REQUEST':
      const message = handleYTDLPRequest(args);      
      sendMessage({ type: 'REQUEST_RESPONSE', message: message })
      return;

    default:
      sendMessage({ type: 'ERROR', message: "Invalid Command" })
      return;
  }
}

function sendMessage(msg) {
  const response = Buffer.from(JSON.stringify(msg), "utf-8");
  console.log("SENDING TO EXTENSION: " + response);

  var header = Buffer.alloc(4);
  header.writeUInt32LE(response.length, 0);

  process.stdout.write(header);
  process.stdout.write(response);
}

function handleYTDLPDownload(ytdlpArguments){
  const defaultDownloadsPath = path.join(os.homedir(), "Downloads");
  if (ytdlpArguments[0] !== "-P") // use default downloads path if no path provided
  ytdlpArguments.splice(0, 0, "-P", defaultDownloadsPath);
  console.log("Executing command: " + "yt-dlp " + ytdlpArguments.join(" "));
  executeDownload("yt-dlp", ytdlpArguments);
}

function handleYTDLPRequest(args){
  console.log("Executing Command: " + "yt-dlp " + args.join(" "));
  const message = execSync('yt-dlp ' + args.join(" "));
  return message.toString();
}

function killAllChildren() {
  const processesArray = readProcessesFile();
  processesArray.forEach((pid) => {
    pid = Number(pid);
    const name = getProcessName(pid);
    if(name === 'yt-dlp.exe'){
      treeKill(pid, "SIGINT", (err) => {
        if (err)
          console.log(
            `Failed to kill process PID: ${pid} - ${err.message}`
          );
        else console.log(`Killed process PID: ${pid}`);
      });
    } else if (name) {
      console.log(`Skipping PID ${pid} — now belongs to ${name}`);
    } else {
      console.log(`Skipping PID ${pid} — process not found`);
    }
  });
  clearProcessesFile();
}



function executeDownload(command, arguments) {
  const thisProcess = spawn(command, arguments)

  addToProcessesFile(thisProcess.pid);

  thisProcess.stdout.on("data", (data) => {
    console.log(`stdout: ${data}`);
  });

  thisProcess.stderr.on("data", (data) => {
    console.log(`stderr: ${data}`);
  });

  thisProcess.on("close", (code) => {
    console.log(`child process exited with code ${code}`);
    removeFromProcessesFile(thisProcess.pid);
  });
}

function addToProcessesFile(pid){
  pid = Number(pid);
  const data = [pid]
  if(fs.existsSync('./processes.json')){
    const jsonData = JSON.parse(fs.readFileSync("./processes.json", "utf8"));
    data.push(...jsonData);
  }
  writeToProcessesFile(data);
}

function removeFromProcessesFile(pid){
  pid = Number(pid);
  if (!fs.existsSync("./processes.json")) return;
  const data = JSON.parse(fs.readFileSync("./processes.json", "utf8"));
  const idx = data.indexOf(pid);
  if (idx !== -1) {
    const newData = data.filter((v) => v !== pid);
    writeToProcessesFile(newData);
  }
}

function writeToProcessesFile(processesArray){
  const processesJson = JSON.stringify(processesArray, null, 2);
  fs.writeFileSync("./processes.json", processesJson);
}

function readProcessesFile(){
  if(!fs.existsSync('./processes.json')) return [];
  try {
    return JSON.parse(fs.readFileSync("./processes.json", "utf8"));
  } catch {
    return [];
  }
}

function clearProcessesFile(){
  fs.writeFileSync('./processes.json', '[]')
}

// For checking if PID is yt-dlp
function getProcessName(pid) {
  try {
    // /FO CSV = CSV format, /NH = No header
    const output = execSync(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`, { encoding: 'utf8' });
    if (!output.trim()) return null;
    const name = output.split(',')[0].replace(/"/g, '');
    return name;
  } catch {
    return null;
  }
}
