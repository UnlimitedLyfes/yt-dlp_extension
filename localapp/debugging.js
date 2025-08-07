const { spawn } = require("node:child_process");
const path = require("path");
const os = require("os");

handleMessage({ text: "https://www.youtube.com/watch?v=zpiv39ELDjk" });

function handleMessage(message) {
  const downloadsPath = path.join(os.homedir(), "Downloads");
  const args = ['-P', downloadsPath, message.text];

  executeCommand("yt-dlp", args);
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