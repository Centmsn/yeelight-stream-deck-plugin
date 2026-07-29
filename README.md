# Yeelight Stream Deck Plugin

Control a [Yeelight Screen Light Bar Pro](https://en.yeelight.com/product/led-screen-light-bar-pro/) directly from a Stream Deck+, using Yeelight's local LAN API (no cloud, no third-party bridge).

## Features

- **Main Light (dial)** — press to toggle power, rotate to adjust brightness. The dial's LCD screen shows the current brightness (or `OFF`) at all times, including changes made outside the plugin (e.g. from the Yeelight app).
- **Main Light On / Main Light Off (key/touch)** — deterministic on/off keys for the main light, independent of current state. Useful in Multi-Actions or scenes where a toggle's outcome would be unpredictable.
- **Background Light (key/touch)** — toggles the ambient background light, with the key title reflecting on/off state.
- **Background Light On / Background Light Off (key/touch)** — deterministic on/off keys for the background light, same rationale as the main light's on/off keys.
- **Linked power** — optional setting to make the main dial's power toggle turn the background light on/off together with the main light, in lockstep.
- Raw TCP control over Yeelight's LAN API (port 55443) — no heavy SDK dependency, auto-reconnects if the light goes offline, and never crashes the Stream Deck app if the light is unreachable.

## Requirements

- A Stream Deck+ (the dial/encoder actions require its touchscreen and rotary dials).
- A Yeelight Screen Light Bar Pro (or compatible Yeelight device) with **LAN Control enabled**:
  1. Open the Yeelight app (or Xiaomi Home app, depending on what you used to set it up).
  2. Tap your Screen Light Bar Pro to open its control screen.
  3. Open Settings (gear icon / three dots).
  4. Toggle **LAN Control** on.

  Without this, the plugin's local TCP commands will be silently blocked by the light.

- [Node.js](https://nodejs.org/) 24+ and the [Elgato Stream Deck CLI](https://www.npmjs.com/package/@elgato/cli) (`npm install -g @elgato/cli`).

## Installation (from source)

```sh
git clone https://github.com/wojciechrygorowicz/yeelight-stream-deck-plugin.git
cd yeelight-stream-deck-plugin
npm install
streamdeck link com.yeelight-streamdeck.plugin.sdPlugin
streamdeck restart com.yeelight-streamdeck.plugin
```

This symlinks the plugin into Stream Deck's plugin directory and starts it. The two actions — **Main Light** and **Background Light** — will appear under the "Yeelight Control" category in the Stream Deck app's action list, ready to drag onto your device.

## Configuration

Open either action's Property Inspector (click it once placed on a key/dial) and set:

- **Yeelight IP** — your light's LAN IP address. To find it:
  1. Open the Yeelight/Xiaomi Home app.
  2. Tap your Screen Light Bar Pro.
  3. Open Settings → Device Info (or Network Info).
  4. The IP will look like `192.168.1.x`, `192.168.0.x`, or `10.0.0.x`.
- **Link background light to main power** — when checked, pressing the main dial turns both the main and background lights on/off together, instead of the main light alone.

Both settings are shared globally across all instances of the actions and persist across Stream Deck restarts.

## Development

After changing plugin code, reload it with:

```sh
streamdeck restart com.yeelight-streamdeck.plugin
```

Manifest changes (e.g. action layout, encoder config) are read by the Stream Deck app itself, not just the plugin process — if a change doesn't show up after a restart, fully quit and reopen the Stream Deck app, or remove and re-add the action to its key/dial.

Plugin logs (`console.log`/`console.error` output) are written to `com.yeelight-streamdeck.plugin.sdPlugin/logs/`.

## License

[MIT](LICENSE)
