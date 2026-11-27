import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

function event() {
  const listeners = [];
  return {
    addListener: listener => listeners.push(listener),
    emit: (...args) => listeners.forEach(listener => listener(...args)),
  };
}

function port() {
  return {
    name: 'downloads', sender: { id: 'extension' },
    onMessage: event(), onDisconnect: event(), messages: [],
    postMessage(message) { this.messages.push(message); },
  };
}

test('closing and reopening the popup reuses the helper and resumes status updates', () => {
  const helpers = [];
  const runtime = {
    id: 'extension', onConnect: event(),
    connectNative() {
      const helper = port();
      helpers.push(helper);
      return helper;
    },
  };
  const source = readFileSync(new URL('../../extension/src/background.js', import.meta.url), 'utf8');
  runInNewContext(source, { chrome: { runtime } });
  const first = port();
  runtime.onConnect.emit(first);
  first.onMessage.emit({ type: 'refresh' });
  assert.equal(helpers[0].messages[0].type, 'status');

  first.onDisconnect.emit();
  const snapshot = { type: 'snapshot', jobs: [{ id: 'job' }], missing: [] };
  helpers[0].onMessage.emit(snapshot);
  assert.equal(first.messages.length, 0);

  const second = port();
  runtime.onConnect.emit(second);
  second.onMessage.emit({ type: 'refresh' });
  assert.equal(helpers.length, 1);
  assert.equal(helpers[0].messages[1].type, 'status');
  helpers[0].onMessage.emit(snapshot);
  assert.equal(second.messages[0], snapshot);

  helpers[0].onDisconnect.emit();
  assert.equal(second.messages.at(-1).type, 'disconnected');
  second.onMessage.emit({ type: 'refresh' });
  assert.equal(helpers.length, 2);
  assert.equal(helpers[1].messages[0].type, 'status');
});
