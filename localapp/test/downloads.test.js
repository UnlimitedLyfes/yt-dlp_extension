import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { createDownloadManager } from '../downloads.js';

const flush = () => new Promise(resolve => setImmediate(resolve));
const options = {
  url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  format: 'video', resolution: 'BEST', start: '', end: '',
};

async function simulate(overrides) {
  const messages = [];
  const children = [];
  const manager = createDownloadManager(message => messages.push(message), {
    check: async () => [],
    launch() {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.pid = 100 + children.length;
      child.exitCode = null;
      child.signalCode = null;
      children.push(child);
      return child;
    },
    ...overrides,
  });
  manager.handle({ type: 'status' });
  await flush();
  return {
    manager, messages, children,
    start() {
      manager.handle({ type: 'download', options });
      return messages.at(-1).job;
    },
  };
}

test('publishes progress and final output after a successful exit', async () => {
  const app = await simulate();
  assert.equal(app.start().status, 'starting');
  const child = app.children[0];
  child.emit('spawn');
  child.stdout.write('progr');
  child.stdout.write('ess: 45.2%\n');
  assert.equal(app.messages.at(-1).job.progress, 45.2);
  child.stdout.write('postprocess:started\n');
  assert.equal(app.messages.at(-1).job.status, 'processing');
  child.stdout.end('output:"C:/Downloads/test.mp4"\n');
  child.stderr.end();
  child.emit('close', 0);
  assert.equal(app.messages.at(-1).job.status, 'completed');
  assert.equal(app.messages.at(-1).job.output, 'C:/Downloads/test.mp4');
  app.manager.handle({ type: 'status' });
  assert.equal(app.messages.at(-1).jobs[0].files, 1);
});

test('reports a missing executable and rejects failed or empty downloads', async () => {
  const app = await simulate();
  app.start();
  app.children[0].emit('error', Object.assign(new Error('missing'), { code: 'ENOENT' }));
  assert.match(app.messages.at(-1).job.error, /Install yt-dlp/);
  assert.equal(app.messages.at(-1).job.status, 'failed');

  app.start();
  app.children[1].stderr.write('ERROR: Video unavailable\n');
  app.children[1].emit('close', 1);
  assert.equal(app.messages.at(-1).job.error, 'ERROR: Video unavailable');

  app.start();
  app.children[2].emit('close', 0);
  assert.match(app.messages.at(-1).job.error, /no files/);
});

test('reports missing dependencies before allowing downloads', async () => {
  const app = await simulate({ check: async () => ['ffmpeg'] });
  assert.deepEqual(app.messages.at(-1).missing, ['ffmpeg']);
  app.start();
  assert.equal(app.children.length, 0);
  assert.equal(app.messages.at(-1).type, 'error');
});

test('cancellation leaves other jobs alone and waits for the process to close', async () => {
  let confirm;
  const terminated = [];
  const app = await simulate({
    terminate: child => {
      terminated.push(child.pid);
      return new Promise(resolve => { confirm = resolve; });
    },
  });
  const first = app.start();
  const second = app.start();
  for (const child of app.children) child.emit('spawn');
  app.manager.handle({ type: 'cancel', id: first.id });
  assert.deepEqual(terminated, [app.children[0].pid]);
  assert.equal(app.messages.at(-1).job.status, 'cancelling');
  app.children[0].emit('close', 1);
  assert.equal(app.messages.at(-1).job.status, 'cancelling');
  confirm();
  await flush();
  assert.equal(app.messages.at(-1).job.status, 'cancelled');
  app.manager.handle({ type: 'status' });
  assert.equal(app.messages.at(-1).jobs.find(job => job.id === second.id).status, 'running');
});

test('a failed stop is visible and can be retried', async () => {
  let attempts = 0;
  const app = await simulate({
    terminate: async () => {
      if (++attempts === 1) throw new Error('cannot stop');
    },
  });
  const job = app.start();
  app.children[0].emit('spawn');
  app.manager.handle({ type: 'cancel', id: job.id });
  await flush();
  assert.equal(app.messages.at(-1).job.status, 'running');
  assert.match(app.messages.at(-1).job.error, /Could not stop/);
  app.manager.handle({ type: 'cancel-all' });
  await flush();
  app.children[0].emit('close', 1);
  assert.equal(app.messages.at(-1).job.status, 'cancelled');
});
