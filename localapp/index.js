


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

let msgLength;
process.stdin.on("readable", () => {
  let chunk;
  
  if (!msgLength){
    chunk = process.stdin.read(4);
    if (!chunk) return;
    msgLength = chunk.readUInt32LE(0);
  }
  
  chunk = process.stdin.read(msgLength);
  if(!chunk) return;

  msgLength = null;

  const message = JSON.parse(chunk.toString());
  const downloadsPath = path.join(os.homedir(), "Downloads");
  const arguments = [`-P ${downloadsPath}`, message.text];

  executeCommand("yt-dlp", arguments)
  
  sendResponse({ status: "started", args: arguments });
});
  


function sendResponse(obj) {
  const response = Buffer.from(JSON.stringify(obj));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(response.length, 0);
  process.stdout.write(header);
  process.stdout.write(response);
}

function executeCommand(command, arguments){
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