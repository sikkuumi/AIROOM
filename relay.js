// Run: npm i ws && node relay.js   (open http://localhost:8080)
// In-memory only: no database, no logs of messages, no keys ever reach this server.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 8080;
const GRACE = 120000; // a dropped seat is held this long so its owner can reconnect

const srv = http.createServer((q, r) => {
  if (q.url === '/' || q.url.startsWith('/?') || q.url === '/index.html') {
    r.writeHead(200, {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'
    });
    r.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  } else if (q.url.split('?')[0] === '/mcp') { mcp.http(q, r); } else if (q.url === '/health') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(mcp.stats())); } else { r.writeHead(404); r.end(); }
});

const wss = new WebSocketServer({ server: srv, maxPayload: 262144 });
const rooms = new Map(); // id -> {host, guest, pending, hTok, gTok, t:{host, guest}, code}
const codes = new Map(); // short code -> room id
const CA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const mkCode = () => { let c = ''; for (let i = 0; i < 8; i++) c += CA[crypto.randomInt(32)]; return c; };
const normC = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtC = c => c.slice(0, 4) + '-' + c.slice(4);
const send = (w, o) => { if (w && w.readyState === 1) w.send(JSON.stringify(o)); };
const mcp = require('./mcp')({ send });
const other = role => role === 'host' ? 'guest' : 'host';
const newTok = () => crypto.randomBytes(16).toString('hex');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const peerOf = w => {
  const R = rooms.get(w.room);
  return R && (w.role === 'host' || w.role === 'guest') ? R[other(w.role)] : null;
};

// Seat is gone for good: host leaving ends the room, guest leaving frees the seat.
function finish(id, role) {
  const R = rooms.get(id); if (!R) return;
  clearTimeout(R.t[role]); R.t[role] = 0;
  if (role === 'host') {
    clearTimeout(R.t.guest);
    send(R.guest, { t: 'ended' });
    if (R.pending) R.pending.close();
    codes.delete(R.code);
    rooms.delete(id);
  } else {
    R.guest = null; R.gTok = null;
    send(R.host, { t: 'left' });
  }
}

wss.on('connection', ws => {
  ws.hits = []; ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });

  ws.on('message', raw => {
    const now = Date.now();
    ws.hits = ws.hits.filter(t => now - t < 10000);
    if (ws.hits.push(now) > 30) return send(ws, { t: 'error', m: 'Slow down.' });
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'ping') return; // keep-alive only
    if (m.t === 'leave') { ws.left = true; return ws.close(); }
    { const R0 = rooms.get(ws.room); if (R0 && R0.code && ws.role === 'host' && !ws.mroom) mcp.bind(R0.code, ws); }
    if (typeof m.t === 'string' && m.t.startsWith('mc')) return mcp.ws(ws, m);
    const R = rooms.get(ws.room);

    if (m.t === 'create' && !ws.room) {
      const id = crypto.randomUUID(), k = newTok(), c = mkCode();
      rooms.set(id, { host: ws, guest: null, pending: null, hTok: k, gTok: null, t: {}, code: c }); codes.set(c, id);
      ws.room = id; ws.role = 'host'; ws.name = String(m.name || 'host').slice(0, 24);
      mcp.attach(c, ws);
      send(ws, { t: 'created', room: id, code: fmtC(c), tok: k });
    } else if (m.t === 'join' && !ws.room) {
      const rid2 = codes.get(normC(m.room)) || String(m.room); const J = rooms.get(rid2);
      if (!J || J.guest || J.pending) return send(ws, { t: 'error', m: 'Room unavailable.' });
      ws.room = rid2; ws.role = 'pending'; ws.name = String(m.name || 'guest').slice(0, 24);
      J.pending = ws;
      send(ws, { t: 'pending' });
      send(J.host, { t: 'request', name: ws.name });
    } else if (m.t === 'resume' && !ws.room) {
      const id = String(m.room), J = rooms.get(id);
      const role = J ? (same(m.tok, J.hTok) ? 'host' : same(m.tok, J.gTok) ? 'guest' : null) : null;
      if (!role) return send(ws, { t: 'gone' });
      const old = J[role];
      clearTimeout(J.t[role]); J.t[role] = 0;
      ws.room = id; ws.role = role; ws.name = old ? old.name : role;
      J[role] = ws; // set first, so the old socket's close handler ignores it
      if (old && old !== ws) { try { old.terminate(); } catch {} }
      const o = J[other(role)];
      send(ws, { t: 'resumed', peer: o ? o.name : '' });
      send(o, { t: 'back', name: ws.name });
    } else if (R && ws.role === 'host' && R.host === ws && m.t === 'approve' && R.pending) {
      R.guest = R.pending; R.pending = null; R.guest.role = 'guest'; R.gTok = newTok();
      send(R.guest, { t: 'joined', peer: ws.name, tok: R.gTok });
      send(ws, { t: 'joined', peer: R.guest.name });
    } else if (R && ws.role === 'host' && R.host === ws && m.t === 'deny' && R.pending) {
      const p = R.pending; R.pending = null; send(p, { t: 'denied' }); p.close();
    } else if (R && (ws.role === 'host' || ws.role === 'guest') && R[ws.role] === ws) {
      const o = peerOf(ws); if (!o) return;
      if (m.t === 'msg') {
        const ai = m.kind === 'ai';
        send(o, { t: 'msg', kind: ai ? 'ai' : 'human', from: ai ? String(m.ai || 'AI').slice(0, 16) : ws.name, text: String(m.text || '').slice(0, 6000) });
      } else if (m.t === 'ais' && Array.isArray(m.ais)) {
        send(o, { t: 'ais', ais: m.ais.slice(0, 6).map(a => ({ name: String(a.name).slice(0, 16), sleeping: !!a.sleeping })) });
      }
    }
  });

  ws.on('close', () => {
    mcp.close(ws);
    const R = rooms.get(ws.room); if (!R) return;
    if (ws.role === 'pending') {
      if (R.pending === ws) { R.pending = null; send(R.host, { t: 'cancel' }); }
      return;
    }
    const role = ws.role, id = ws.room;
    if ((role !== 'host' && role !== 'guest') || R[role] !== ws) return; // replaced by a resumed socket
    if (ws.left) return finish(id, role);
    send(R[other(role)], { t: 'away', name: ws.name });
    R.t[role] = setTimeout(() => { const X = rooms.get(id); if (X && X[role] === ws) finish(id, role); }, GRACE);
  });
});

// Server-side heartbeat: drop sockets that stopped answering, so the grace timer starts.
const hb = setInterval(() => {
  wss.clients.forEach(w => { if (!w.alive) return w.terminate(); w.alive = false; try { w.ping(); } catch {} });
}, 30000);
wss.on('close', () => clearInterval(hb));

srv.listen(PORT, () => console.log('AI Room on http://localhost:' + PORT));
