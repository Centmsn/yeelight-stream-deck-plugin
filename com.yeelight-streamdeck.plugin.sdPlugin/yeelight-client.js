import net from 'node:net';
import EventEmitter from 'node:events';

const YEELIGHT_PORT = 55443;
const RECONNECT_DELAY_MS = 3000;
// Guards against unbounded memory growth if the device ever sends data
// without a `\r\n` terminator (malformed firmware response, garbled packet).
const MAX_BUFFER_BYTES = 65536;

/**
 * Manages a raw TCP connection to a Yeelight device's LAN Control API.
 * Emits: 'connected', 'disconnected', 'connectionError', 'stateChange'.
 *
 * Uses 'connectionError' rather than the special EventEmitter 'error' event,
 * since Node throws when 'error' is emitted with no listener attached and a
 * disconnected light must never crash the plugin process.
 */
class YeelightClient extends EventEmitter {
  constructor(ip, port = YEELIGHT_PORT) {
    super();
    this.ip = ip;
    this.port = port;

    this.socket = null;
    this.connected = false;
    this.buffer = '';
    this.nextId = 1;
    this.reconnectTimer = null;
    this.stopped = true;

    this.state = {
      power: null,
      bright: null,
      bgPower: null,
      bgBright: null
    };

    this._pendingPropRequest = null;
  }

  connect() {
    this.stopped = false;
    this._teardownSocket();

    const socket = new net.Socket();
    this.socket = socket;

    socket.on('connect', () => {
      this.connected = true;
      this.buffer = '';
      this.emit('connected');
      this._requestState();
    });

    socket.on('data', (chunk) => this._handleData(chunk));

    socket.on('error', (err) => {
      console.error(`[YeelightClient] socket error (${this.ip}:${this.port}):`, err.message);
      this.emit('connectionError', err);
    });

    socket.on('close', () => {
      this.connected = false;
      this.emit('disconnected');
      this._scheduleReconnect();
    });

    socket.connect(this.port, this.ip);
  }

  close() {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this._teardownSocket();
  }

  setIp(ip) {
    if (ip === this.ip) return;
    this.ip = ip;
    if (!this.stopped) this.connect();
  }

  toggle() {
    this._send('toggle', []);
    if (this.state.power !== null) {
      this._updateState({ power: this.state.power === 'on' ? 'off' : 'on' });
    }
  }

  setPower(power, effect = 'smooth', duration = 500) {
    this._send('set_power', [power, effect, duration]);
    this._updateState({ power });
  }

  bgSetPower(power, effect = 'smooth', duration = 500) {
    this._send('bg_set_power', [power, effect, duration]);
    this._updateState({ bgPower: power });
  }

  setBrightness(value, effect = 'smooth', duration = 100) {
    const bright = Math.max(1, Math.min(100, Math.round(value)));
    this._send('set_bright', [bright, effect, duration]);
    this._updateState({ bright });
  }

  bgToggle() {
    this._send('bg_toggle', []);
    if (this.state.bgPower !== null) {
      this._updateState({ bgPower: this.state.bgPower === 'on' ? 'off' : 'on' });
    }
  }

  _requestState() {
    const keys = ['power', 'bright', 'bg_power', 'bg_bright'];
    const id = this._send('get_prop', keys);
    this._pendingPropRequest = { id, keys };
  }

  _send(method, params) {
    const id = this.nextId++;
    if (!this.connected || !this.socket) {
      console.warn(`[YeelightClient] cannot send "${method}", not connected to ${this.ip}:${this.port}`);
      return id;
    }
    const payload = `${JSON.stringify({ id, method, params })}\r\n`;
    try {
      this.socket.write(payload, (err) => {
        if (err) {
          console.error(`[YeelightClient] failed to send "${method}":`, err.message);
        }
      });
    } catch (err) {
      console.error(`[YeelightClient] failed to send "${method}":`, err.message);
    }
    return id;
  }

  _handleData(chunk) {
    this.buffer += chunk.toString('utf8');
    if (this.buffer.length > MAX_BUFFER_BYTES) {
      console.error(`[YeelightClient] received data without a line terminator exceeding ${MAX_BUFFER_BYTES} bytes, discarding buffer`);
      this.buffer = '';
      return;
    }

    const lines = this.buffer.split('\r\n');
    this.buffer = lines.pop();

    for (const line of lines) {
      if (line.trim()) this._handleMessage(line);
    }
  }

  _handleMessage(line) {
    try {
      const message = JSON.parse(line);

      if (message.method === 'props' && message.params) {
        this._updateState(this._mapDeviceProps(message.params));
        return;
      }

      if (this._pendingPropRequest && message.id === this._pendingPropRequest.id && Array.isArray(message.result)) {
        const props = {};
        this._pendingPropRequest.keys.forEach((key, index) => {
          props[key] = message.result[index];
        });
        this._updateState(this._mapDeviceProps(props));
        this._pendingPropRequest = null;
      }
    } catch (err) {
      console.error('[YeelightClient] failed to handle message:', line, err.message);
    }
  }

  _mapDeviceProps(deviceProps) {
    const mapped = {};
    if ('power' in deviceProps) mapped.power = deviceProps.power;
    if ('bright' in deviceProps) mapped.bright = Number(deviceProps.bright);
    if ('bg_power' in deviceProps) mapped.bgPower = deviceProps.bg_power;
    if ('bg_bright' in deviceProps) mapped.bgBright = Number(deviceProps.bg_bright);
    return mapped;
  }

  _updateState(partial) {
    this.state = { ...this.state, ...partial };
    this.emit('stateChange', this.state);
  }

  _scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
  }

  _teardownSocket() {
    if (!this.socket) return;
    this.socket.removeAllListeners();
    this.socket.destroy();
    this.socket = null;
    this.connected = false;
  }
}

export default YeelightClient;
