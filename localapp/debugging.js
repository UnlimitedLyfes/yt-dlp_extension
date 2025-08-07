const testMessage = { text: "https://example.com" };
const messageStr = JSON.stringify(testMessage);
const messageBuffer = Buffer.alloc(4 + Buffer.byteLength(messageStr));
messageBuffer.writeUInt32LE(Buffer.byteLength(messageStr), 0);
messageBuffer.write(messageStr, 4);

process.stdin.push(messageBuffer);
require("./index.js");
