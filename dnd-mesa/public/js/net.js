// Transporte: WebSocket contra server.js (LAN) o bucle local (modo solo, funciona sin servidor).
export class LocalNet {
  constructor() { this.pid = 'solo'; this.isHost = true; this.room = 'SOLO'; this.onMsg = () => {}; this.onPresence = () => {}; this.onClose = () => {}; }
  async connect() { return this; }
  send() {}
  close() {}
}

export class Net {
  constructor() { this.pid = null; this.isHost = false; this.room = null; this.token = null; this.ws = null; this.onMsg = () => {}; this.onPresence = () => {}; this.onClose = () => {}; this.onStatus = () => {}; this.closed = false; }
  connect({ room, name, create, pid, token }) {
    this.opts = { room, name, create, pid: pid || this.pid, token: token || this.token };
    return new Promise((resolve, reject) => {
      const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
      let ws; try { ws = new WebSocket(url); } catch (e) { return reject(e); }
      this.ws = ws; let settled = false;
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ...this.opts, room: this.room || this.opts.room }));
      ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        if (m.t === 'joined') { this.pid = m.pid; this.isHost = m.host; this.room = m.room; if (m.token) this.token = m.token; this.onStatus('ok'); if (!settled) { settled = true; resolve(this); } }
        else if (m.t === 'error') { settled = true; reject(new Error(m.msg)); this.closed = true; ws.close(); }
        else if (m.t === 'presence') this.onPresence(m);
        else if (m.t === 'msg') this.onMsg(m.from, m.data);
      };
      ws.onerror = () => { if (!settled) { settled = true; reject(new Error('No se pudo conectar al servidor. ¿Abriste la app desde la dirección del anfitrión?')); } };
      ws.onclose = () => { this.onStatus('down'); if (!this.closed && settled) this.retry(); else if (!settled) { settled = true; reject(new Error('Conexión cerrada')); } };
    });
  }
  retry(n = 0) { if (this.closed) return; setTimeout(() => { this.connect({ ...this.opts, create: false, pid: this.pid, token: this.token, room: this.room }).catch(() => this.retry(n + 1)); }, Math.min(1000 * 2 ** n, 8000)); }
  send(to, data) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'send', to, data })); }
  close() { this.closed = true; try { this.ws.close(); } catch {} }
}
