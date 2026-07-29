import { SingletonAction } from '@elgato/streamdeck';

/**
 * Deterministic on/off control, as opposed to MainLightAction's dial toggle or
 * BackgroundLightAction's key toggle. Four manifest actions (main/background x
 * on/off) share this implementation, parametrized by `target` and `power`, so
 * their outcome is fixed regardless of current state — safe to chain in a
 * Stream Deck Multi-Action, unlike a toggle.
 */
export class LightPowerAction extends SingletonAction {
  constructor(manifestId, yeelight, settings, power, target = 'main') {
    super();
    this.manifestId = manifestId;
    this.yeelight = yeelight;
    this.settings = settings;
    this.power = power;
    this.target = target;
  }

  async onKeyDown(ev) {
    await this._setPower();
  }

  async onTouchTap(ev) {
    await this._setPower();
  }

  async _setPower() {
    try {
      if (this.target === 'background') {
        this.yeelight.bgSetPower(this.power);
      } else {
        this.yeelight.setPower(this.power);
        // "Link background light to main power": the main light drives the
        // background light, not the reverse — background actions stay independent.
        if (this.settings.linkBackground) {
          this.yeelight.bgSetPower(this.power);
        }
      }
    } catch (err) {
      console.error(`[LightPowerAction:${this.target}:${this.power}] failed to set power:`, err.message);
    }
  }
}
