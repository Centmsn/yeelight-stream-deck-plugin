import { SingletonAction } from '@elgato/streamdeck';

export class BackgroundLightAction extends SingletonAction {
  manifestId = 'com.yeelight-streamdeck.plugin.background-light';

  constructor(yeelight) {
    super();
    this.yeelight = yeelight;
  }

  async onKeyDown(ev) {
    await this._toggleAndUpdate(ev.action);
  }

  async onTouchTap(ev) {
    await this._toggleAndUpdate(ev.action);
  }

  async _toggleAndUpdate(action) {
    try {
      this.yeelight.bgToggle();
      const isOn = this.yeelight.state.bgPower === 'on';
      await action.setTitle(isOn ? 'On' : 'Off');
    } catch (err) {
      console.error('[BackgroundLightAction] failed to toggle background light:', err.message);
    }
  }
}
