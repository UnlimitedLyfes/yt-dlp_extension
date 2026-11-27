const MAX_MESSAGE_BYTES = 64 * 1024;

export function encodeMessage(message) {
  const payload = Buffer.from(JSON.stringify(message), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(payload.length);
  return Buffer.concat([header, payload]);
}

export function createMessageReader(onMessage, onInvalidJson) {
  let pending = Buffer.alloc(0);

  return chunk => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 4) {
      const length = pending.readUInt32LE();
      if (length === 0 || length > MAX_MESSAGE_BYTES) {
        throw new Error('Invalid native message length.');
      }
      if (pending.length < 4 + length) return;

      const payload = pending.toString('utf8', 4, 4 + length);
      pending = pending.subarray(4 + length);
      let message;
      try {
        message = JSON.parse(payload);
      } catch {
        onInvalidJson();
        continue;
      }
      onMessage(message);
    }
  };
}
