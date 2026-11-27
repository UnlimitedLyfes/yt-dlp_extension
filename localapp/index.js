import { createDownloadManager } from './downloads.js';
import { createMessageReader, encodeMessage } from './protocol.js';

let connected = true;
function send(message) {
  if (connected) process.stdout.write(encodeMessage(message));
}
const manager = createDownloadManager(send);
const read = createMessageReader(manager.handle, () => send({ type: 'error', error: 'Invalid native message.' }));

function disconnect() {
  if (!connected) return;
  connected = false;
  process.stdin.destroy();
  manager.close();
}

process.stdin.on('data', chunk => {
  try {
    read(chunk);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    disconnect();
  }
});
process.stdin.on('end', disconnect);
process.stdin.on('error', disconnect);
process.stdout.on('error', disconnect);
