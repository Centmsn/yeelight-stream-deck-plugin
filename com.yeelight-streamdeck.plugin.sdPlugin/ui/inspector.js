let websocket = null;
let uuid = null;
// Cached so a change to one field doesn't clobber the other when saving,
// since setGlobalSettings replaces the whole settings object.
let currentSettings = {};

// Called directly by the Stream Deck app once the property inspector page has loaded.
function connectElgatoStreamDeckSocket(inPort, inPropertyInspectorUUID, inRegisterEvent, inInfo, inActionInfo) {
  uuid = inPropertyInspectorUUID;
  websocket = new WebSocket(`ws://127.0.0.1:${inPort}`);

  websocket.onopen = () => {
    websocket.send(JSON.stringify({ event: inRegisterEvent, uuid }));
    websocket.send(JSON.stringify({ event: 'getGlobalSettings', context: uuid }));
  };

  websocket.onmessage = (message) => {
    const { event, payload } = JSON.parse(message.data);
    if (event === 'didReceiveGlobalSettings') {
      currentSettings = payload.settings ?? {};
      document.getElementById('ip').value = currentSettings.ip ?? '';
      document.getElementById('linkBackground').checked = Boolean(currentSettings.linkBackground);
    }
  };
}

function saveSettings() {
  if (!websocket || websocket.readyState !== WebSocket.OPEN) return;

  currentSettings = {
    ...currentSettings,
    ip: document.getElementById('ip').value.trim(),
    linkBackground: document.getElementById('linkBackground').checked
  };

  websocket.send(JSON.stringify({
    event: 'setGlobalSettings',
    context: uuid,
    payload: currentSettings
  }));
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('ip').addEventListener('change', saveSettings);
  document.getElementById('linkBackground').addEventListener('change', saveSettings);
});
