// Run: npm i ws && node relay.js   (open http://localhost:8080)
// In-memory only: no database, no logs of messages, no keys ever reach this server.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 8080;

const srv = http.createServer((q, r) => {
  if (q.url === '/' || q.url.startsWith('/?') || q.url === '/index.html') {
    r.writeHead(200, {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'
    });
    r.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  } else { r.writeHead(404); r.end(); }
});

const wss = new WebSocketServer({ server: srv, maxPayload: 16384 });
const rooms = new Map(); // id -> {host, guest, pending}
const send = (w, o) => { if (w && w.readyState === 1) w.send(JSON.stringify(o)); };
const peerOf = w => {
  const R = rooms.get(w.room);
  return R ? (w.role === 'host' ? R.guest : w.role === 'guest' ? R.host : null) : null;
};

wss.on('connection', ws => {
  ws.hits = [];
  ws.on('message', raw => {
    const now = Date.now();
    ws.hits = ws.hits.filter(t => now - t < 10000);
    if (ws.hits.push(now) > 30) return send(ws, { t: 'error', m: 'Slow down.' });
    let m; try { m = JSON.parse(raw); } catch { return; }
    const R = rooms.get(ws.room);

    if (m.t === 'create' && !ws.room) {
      const id = crypto.randomUUID();
      rooms.set(id, { host: ws, guest: null, pending: null });
      ws.room = id; ws.role = 'host'; ws.name = String(m.name || 'host').slice(0, 24);
      send(ws, { t: 'created', room: id });
    } else if (m.t === 'join' && !ws.room) {
      const J = rooms.get(String(m.room));
      if (!J || J.guest || J.pending) return send(ws, { t: 'error', m: 'Room unavailable.' });
      ws.room = String(m.room); ws.role = 'pending'; ws.name = String(m.name || 'guest').slice(0, 24);
      J.pending = ws;
      send(ws, { t: 'pending' });
      send(J.host, { t: 'request', name: ws.name });
    } else if (R && ws.role === 'host' && m.t === 'approve' && R.pending) {
      R.guest = R.pending; R.pending = null; R.guest.role = 'guest';
      send(R.guest, { t: 'joined', peer: ws.name });
      send(ws, { t: 'joined', peer: R.guest.name });
    } else if (R && ws.role === 'host' && m.t === 'deny' && R.pending) {
      send(R.pending, { t: 'denied' }); R.pending.close(); R.pending = null;
    } else if (R && (ws.role === 'host' || ws.role === 'guest')) {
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
    const R = rooms.get(ws.room); if (!R) return;
    if (ws.role === 'host') { send(R.guest, { t: 'ended' }); if (R.pending) R.pending.close(); rooms.delete(ws.room); }
    else if (ws.role === 'guest') { R.guest = null; send(R.host, { t: 'left' }); }
    else if (ws.role === 'pending') { R.pending = null; send(R.host, { t: 'left' }); }
  });
});

srv.listen(PORT, () => console.log('AI Room on http://localhost:' + PORT));
