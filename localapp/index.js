const { exec, spawn } = require("node:child_process");



const arguments = passedMessage.split(' ');
const command = spawn('yt-dlp', arguments);