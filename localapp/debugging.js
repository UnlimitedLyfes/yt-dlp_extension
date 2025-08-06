const { spawn } = require("node:child_process");
const os = require("os");
const path = require("path");

const downloadsPath = path.join(os.homedir(), "Downloads");
const message = { text: "https://www.youtube.com/watch?v=zpiv39ELDjk" };
const arguments = [`-P ${downloadsPath}`, message.text];

const command = spawn("yt-dlp", arguments);

command.stdout.on("data", (data) => {
  console.log(`stdout: ${data}`);
});

command.stderr.on("data", (data) => {
  console.error(`stderr: ${data}`);
});

command.on("close", (code) => {
  console.log(`child process exited with code ${code}`);
});