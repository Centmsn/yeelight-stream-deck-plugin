import { SingletonAction } from '@elgato/streamdeck';

const BRIGHTNESS_STEP = 2;
const ROTATE_DEBOUNCE_MS = 100;
const DEFAULT_BRIGHTNESS = 50;

export class MainLightAction extends SingletonAction {
  manifestId = 'com.yeelight-streamdeck.plugin.main-light';

  constructor(yeelight, settings) {
    super();
    this.yeelight = yeelight;
    this.settings = settings;
    // Coalesces bursts of dialRotate ticks per action instance so we send at
    // most one command every ROTATE_DEBOUNCE_MS instead of flooding the TCP
    // connection on every tick.
    this.pendingRotations = new Map();

    // Single source of truth for the dial's screen: fires on every command we
    // send (toggle, brightness) as well as unsolicited updates pushed by the
    // device itself (e.g. changed from the Yeelight app), so the screen never
    // goes stale.
    this.yeelight.on('stateChange', (state) => this._pushFeedback(state));
  }

  async onWillAppear(ev) {
    try {
      await ev.action.setFeedback(this._feedbackFor(this.yeelight.state));
    } catch (err) {
      console.error('[MainLightAction] failed to set initial dial feedback:', err.message);
    }
  }

  _feedbackFor(state) {
    if (state.power === 'off') {
      return { value: 'OFF', indicator: 0 };
    }
    const brightness = state.bright ?? DEFAULT_BRIGHTNESS;
    return { value: `${brightness}%`, indicator: brightness };
  }

  _pushFeedback(state) {
    const feedback = this._feedbackFor(state);
    this.actions.forEach((action) => {
      action.setFeedback(feedback).catch((err) => {
        console.error('[MainLightAction] failed to update dial feedback:', err.message);
      });
    });
  }

  async onDialDown(ev) {
    try {
      if (this.settings.linkBackground) {
        const target = this.yeelight.state.power === 'on' ? 'off' : 'on';
        this.yeelight.setPower(target);
        this.yeelight.bgSetPower(target);
      } else {
        this.yeelight.toggle();
      }
    } catch (err) {
      console.error('[MainLightAction] failed to toggle power:', err.message);
    }
  }

  async onDialRotate(ev) {
    const id = ev.action.id;
    let pending = this.pendingRotations.get(id);
    if (!pending) {
      pending = { ticks: 0, timer: null };
      this.pendingRotations.set(id, pending);
    }

    pending.ticks += ev.payload.ticks;

    if (pending.timer) return;

    pending.timer = setTimeout(() => {
      try {
        const currentBrightness = this.yeelight.state.bright ?? DEFAULT_BRIGHTNESS;
        const brightness = Math.max(1, Math.min(100, currentBrightness + pending.ticks * BRIGHTNESS_STEP));

        this.yeelight.setBrightness(brightness);
      } catch (err) {
        console.error('[MainLightAction] failed to apply brightness change:', err.message);
      } finally {
        pending.ticks = 0;
        pending.timer = null;
      }
    }, ROTATE_DEBOUNCE_MS);
  }
}
