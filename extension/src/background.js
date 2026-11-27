/* global chrome */
const HOST = 'local.unlimitedlyfes.ytdlp_extension';
const popups = new Set();
let native;

function broadcast(message) {
  for (const popup of popups) popup.postMessage(message);
}

function connect() {
  if (!native) {
    const port = chrome.runtime.connectNative(HOST);
    native = port;
    port.onMessage.addListener(broadcast);
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message;
      if (native !== port) return;
      native = undefined;
      broadcast({
        type: 'disconnected',
        error: reason || 'The Windows helper disconnected.',
      });
    });
  }
  return native;
}

chrome.runtime.onConnect.addListener(popup => {
  if (popup.name !== 'downloads' || popup.sender?.id !== chrome.runtime.id) return;
  popups.add(popup);
  popup.onDisconnect.addListener(() => { popups.delete(popup); });
  popup.onMessage.addListener(message => {
    try {
      if (message?.type === 'refresh') {
        connect().postMessage({ type: 'status' });
      } else if (['download', 'cancel', 'cancel-all'].includes(message?.type)) {
        if (!native) throw new Error('Reconnect to the Windows helper first.');
        native.postMessage(message);
      } else if (message?.type === 'retry-dependencies') {
        connect().postMessage({ type: 'refresh' });
      }
    } catch (error) {
      popup.postMessage({ type: 'disconnected', error: error.message });
    }
  });
});
