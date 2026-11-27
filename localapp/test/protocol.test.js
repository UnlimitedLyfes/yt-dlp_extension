import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createMessageReader, encodeMessage } from '../protocol.js';

test('retains partial headers and payloads, including split Unicode', () => {
  const messages = [];
  const read = createMessageReader(message => messages.push(message), assert.fail);
  const first = { type: 'download', filename: '曲.mp4' };
  const second = { type: 'status' };
  const frames = Buffer.concat([encodeMessage(first), encodeMessage(second)]);
  for (const byte of frames) read(Buffer.of(byte));
  assert.deepEqual(messages, [first, second]);
});

test('skips malformed JSON and rejects an oversized frame', () => {
  const messages = [];
  let failures = 0;
  const read = createMessageReader(message => messages.push(message), () => { failures++; });
  read(Buffer.concat([Buffer.from([1, 0, 0, 0, 255]), encodeMessage({ type: 'status' })]));
  assert.equal(failures, 1);
  assert.deepEqual(messages, [{ type: 'status' }]);
  assert.throws(() => read(Buffer.from([1, 0, 1, 0])), /length/);
});

test('host entry point reads and replies over framed stdio', { timeout: 5000 }, async () => {
  const filename = fileURLToPath(new URL('../index.js', import.meta.url));
  const host = spawn(process.execPath, [filename], { stdio: ['pipe', 'pipe', 'pipe'] });
  const exits = once(host, 'close');
  const messages = [];
  const read = createMessageReader(message => messages.push(message), assert.fail);
  host.stdout.on('data', read);

  const frame = encodeMessage({ type: 'unknown' });
  host.stdin.write(frame.subarray(0, 3));
  await new Promise(resolve => setTimeout(resolve, 20));
  host.stdin.write(frame.subarray(3));

  await new Promise((resolve, reject) => {
    host.stdout.on('data', () => {
      if (messages.length) resolve();
    });
    exits.then(() => reject(new Error('Host closed before replying.')), reject);
  });
  host.stdin.end();
  const [code] = await exits;
  assert.equal(code, 0);
  assert.deepEqual(messages, [{ type: 'error', error: 'Unknown request.' }]);
});
