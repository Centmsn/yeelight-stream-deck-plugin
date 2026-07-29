import streamDeck from '@elgato/streamdeck';

import YeelightClient from './yeelight-client.js';
import { MainLightAction } from './actions/main-light-action.js';
import { LightPowerAction } from './actions/light-power-action.js';
import { BackgroundLightAction } from './actions/background-light-action.js';

// Last line of defense: action handlers already catch their own errors, but a
// bug or a rejected SDK call must never take down the whole plugin process
// while the Stream Deck app is running.
process.on('uncaughtException', (err) => {
  console.error('[plugin] uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[plugin] unhandled rejection:', reason);
});

const yeelight = new YeelightClient(null);
// Shared by reference with the actions so they always see the latest value
// without an async settings fetch on every button press.
const pluginSettings = { ip: null, linkBackground: false };

function applyIp(ip) {
  if (!ip) return;
  const alreadyStarted = !yeelight.stopped;
  yeelight.setIp(ip);
  if (!alreadyStarted) yeelight.connect();
}

function applySettings(settings) {
  if (!settings) return;
  pluginSettings.linkBackground = Boolean(settings.linkBackground);
  applyIp(settings.ip);
}

streamDeck.actions.registerAction(new MainLightAction(yeelight, pluginSettings));
streamDeck.actions.registerAction(
  new LightPowerAction('com.yeelight-streamdeck.plugin.main-light-on', yeelight, pluginSettings, 'on', 'main')
);
streamDeck.actions.registerAction(
  new LightPowerAction('com.yeelight-streamdeck.plugin.main-light-off', yeelight, pluginSettings, 'off', 'main')
);
streamDeck.actions.registerAction(new BackgroundLightAction(yeelight));
streamDeck.actions.registerAction(
  new LightPowerAction(
    'com.yeelight-streamdeck.plugin.background-light-on',
    yeelight,
    pluginSettings,
    'on',
    'background'
  )
);
streamDeck.actions.registerAction(
  new LightPowerAction(
    'com.yeelight-streamdeck.plugin.background-light-off',
    yeelight,
    pluginSettings,
    'off',
    'background'
  )
);

streamDeck.settings.onDidReceiveGlobalSettings((ev) => {
  applySettings(ev.settings);
});

try {
  await streamDeck.connect();
  const settings = await streamDeck.settings.getGlobalSettings();
  if (settings?.ip) {
    applySettings(settings);
  } else {
    console.warn('[plugin] no Yeelight IP configured yet; set one in the Property Inspector');
  }
} catch (err) {
  console.error('[plugin] failed to connect to Stream Deck:', err);
}
