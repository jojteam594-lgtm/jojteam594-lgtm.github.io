#!/usr/bin/env node
// Servidor LAN de "Mesa D&D": sirve la app y retransmite mensajes por WebSocket.
// Sin dependencias. Uso:  node server.js   (puerto con PORT=3000)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'),
  crypto = require('crypto'), os = require('os');

const PORT = +process.env.PORT || 3000;
const ROOT = path.join(__dirname, 'public');
const MAX_PAYLOAD = 4 * 1024 * 1024;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function lanIPs() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  return out;
}

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ips: lanIPs(), port: PORT }));
  }
  if (url.endsWith('/')) url += 'index.html';
  const file = path.normalize(path.join(ROOT, url));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('403'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

/* ---------- WebSocket mínimo (RFC 6455) ---------- */
function frame(op, payload) {
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | op, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}

class Conn {
  constructor(socket) { this.socket = socket; this.buf = Buffer.alloc(0); this.parts = []; this.alive = true; this.pid = null; this.room = null; }
  send(obj) { if (this.alive) this.socket.write(frame(1, Buffer.from(JSON.stringify(obj)))); }
  close() { if (this.alive) { this.alive = false; try { this.socket.end(frame(8, Buffer.alloc(0))); } catch {} } }
  feed(data, onText) {
    this.buf = Buffer.concat([this.buf, data]);
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80);
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      if (len > MAX_PAYLOAD) return this.close();
      const mlen = masked ? 4 : 0;
      if (b.length < off + mlen + len) return;
      let p = Buffer.from(b.subarray(off + mlen, off + mlen + len));
      if (masked) { const m = b.subarray(off, off + 4); for (let i = 0; i < p.length; i++) p[i] ^= m[i & 3]; }
      this.buf = b.subarray(off + mlen + len);
      if (op === 8) return this.close();
      if (op === 9) { this.socket.write(frame(10, p)); continue; }
      if (op === 10) continue;
      this.parts.push(p);
      if (fin) { const text = Buffer.concat(this.parts).toString('utf8'); this.parts = []; onText(text); }
    }
  }
}

/* ---------- Salas ---------- */
const rooms = new Map(); // code -> {code, hostPid, hostToken, players: Map(pid -> {pid,name,conn|null})}
const rid = n => crypto.randomBytes(n).toString('hex');
function newCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (;;) {
    let c = ''; for (let i = 0; i < 4; i++) c += abc[crypto.randomInt(abc.length)];
    if (!rooms.has(c)) return c;
  }
}
function presence(room) {
  return { t: 'presence', hostPid: room.hostPid,
    players: [...room.players.values()].map(p => ({ pid: p.pid, name: p.name, online: !!(p.conn && p.conn.alive) })) };
}
function broadcast(room, obj, exceptPid) {
  for (const p of room.players.values()) if (p.conn && p.conn.alive && p.pid !== exceptPid) p.conn.send(obj);
}

function onMessage(c, text) {
  let m; try { m = JSON.parse(text); } catch { return; }
  if (m.t === 'join') {
    const code = (m.room || '').toUpperCase().trim();
    let room = rooms.get(code);
    const name = String(m.name || 'Aventurero').slice(0, 30);
    if (!room) {
      if (!m.create) return c.send({ t: 'error', msg: 'La sala ' + code + ' no existe.' });
      const rc = newCode();
      room = { code: rc, hostPid: null, hostToken: rid(8), players: new Map(), lastSeen: Date.now() };
      rooms.set(rc, room);
    }
    let pid = m.pid && room.players.has(m.pid) ? m.pid : null;
    let isNew = false;
    if (!pid) { pid = 'p' + rid(4); isNew = true; }
    const rec = room.players.get(pid) || { pid, name, conn: null };
    rec.name = name; rec.conn = c; room.players.set(pid, rec);
    c.pid = pid; c.room = room;
    if (!room.hostPid || (m.token && m.token === room.hostToken)) room.hostPid = pid;
    const isHost = room.hostPid === pid;
    c.send({ t: 'joined', room: room.code, pid, host: isHost, token: isHost ? room.hostToken : undefined, isNew });
    broadcast(room, presence(room)); c.send(presence(room));
    if (!isHost) { const h = room.players.get(room.hostPid); if (h && h.conn) h.conn.send({ t: 'msg', from: pid, data: { a: 'hello' } }); }
    return;
  }
  if (!c.room) return;
  const room = c.room; room.lastSeen = Date.now();
  if (m.t === 'send') {
    const out = { t: 'msg', from: c.pid, data: m.data };
    if (m.to === 'all') broadcast(room, out, c.pid);
    else {
      const target = m.to === 'host' ? room.players.get(room.hostPid) : room.players.get(m.to);
      if (target && target.conn) target.conn.send(out);
    }
  }
}

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = new Conn(socket);
  socket.on('data', d => c.feed(d, t => onMessage(c, t)));
  const gone = () => {
    if (!c.alive && !c.room) return;
    c.alive = false;
    if (c.room) { const rec = c.room.players.get(c.pid); if (rec && rec.conn === c) rec.conn = null; broadcast(c.room, presence(c.room)); }
  };
  socket.on('close', gone); socket.on('error', gone);
});

setInterval(() => { // ping + limpieza de salas abandonadas
  const ping = frame(9, Buffer.alloc(0));
  for (const [code, room] of rooms) {
    let online = 0;
    for (const p of room.players.values()) if (p.conn && p.conn.alive) { online++; try { p.conn.socket.write(ping); } catch {} }
    if (!online && Date.now() - room.lastSeen > 6 * 3600e3) rooms.delete(code);
  }
}, 25000).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  ⚔  Mesa D&D — servidor LAN activo\n');
  console.log('  En esta computadora:  http://localhost:' + PORT);
  for (const ip of lanIPs()) console.log('  Para tus amigos (WiFi): http://' + ip + ':' + PORT);
  console.log('\n  Todos deben estar en la misma red WiFi. Ctrl+C para detener.\n');
});
