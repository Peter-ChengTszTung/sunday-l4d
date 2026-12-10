// HTTP host + WebSocket game server on a single port.
// Dev: Vite runs as middleware (TS transpile + reload). Prod: serves ./dist.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { Room, type Player } from './room';
import { MAX_PLAYERS, parseDifficulty } from '../shared/constants';
import type { ClientMsg } from '../shared/protocol';
import { isTestRoom } from '../shared/testroom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;
const PROD = process.env.NODE_ENV === 'production';
const DIST = path.join(ROOT, 'dist') + path.sep;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => void;

const serveDist: Handler = (req, res) => {
  let url: string;
  try {
    url = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (url === '/') url = '/index.html';
  const file = path.resolve(DIST, '.' + url);
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    const hashed = url.startsWith('/assets/');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
};

let handler: Handler = serveDist;
const server = http.createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200).end('ok');
    return;
  }
  if (req.url === '/api/rooms') {
    const list = [...rooms.values()]
      .filter((r) => r.listed && r.players.size > 0)
      .map((r) => r.info());
    res
      .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify(list));
    return;
  }
  handler(req, res);
});

if (PROD) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('dist/ is missing. Run `npm run build` first.');
    process.exit(1);
  }
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: path.join(ROOT, 'vite.config.ts'),
    server: { middlewareMode: true, ws: { server } },
    appType: 'spa',
  });
  const REVIEWS = path.join(ROOT, 'docs', 'reviews');
  handler = (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    if (u.pathname === '/__dev/pins') {
      if (req.method === 'GET') {
        const ch = (u.searchParams.get('chapter') ?? '').replace(/[^a-z0-9_-]/gi, '');
        if (!ch) {
          res.writeHead(400).end('missing chapter');
          return;
        }
        const file = path.join(REVIEWS, `${ch}-pins.json`);
        const body = fs.existsSync(file)
          ? fs.readFileSync(file, 'utf8')
          : JSON.stringify({ chapter: ch, step: 0, pins: [] });
        res
          .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          .end(body);
        return;
      }
      if (req.method === 'POST') {
        const chunks: Buffer[] = [];
        let bytes = 0;
        req.on('data', (c: Buffer) => {
          bytes += c.length;
          if (bytes <= 512 * 1024) chunks.push(c);
        });
        req.on('end', () => {
          try {
            const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
              chapter?: string;
              step?: number;
              pins?: unknown[];
            };
            const ch = String(payload.chapter ?? '').replace(/[^a-z0-9_-]/gi, '');
            if (!ch || !Array.isArray(payload.pins)) {
              res.writeHead(400).end('invalid pin payload');
              return;
            }
            fs.mkdirSync(REVIEWS, { recursive: true });
            const rel = `docs/reviews/${ch}-pins.json`;
            fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(payload, null, 2) + '\n');
            res
              .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
              .end(JSON.stringify({ ok: true, path: rel }));
          } catch {
            res.writeHead(400).end('bad json');
          }
        });
        return;
      }
    }
    vite.middlewares(req, res);
  };
}

const rooms = new Map<string, Room>();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(): string {
  let c: string;
  do {
    c = Array.from({ length: 4 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join(
      '',
    );
  } while (rooms.has(c));
  return c;
}

// Dev servers accept the step-jump debug message (map testing).
const ALLOW_DEBUG = !PROD || process.env.ALLOW_DEBUG === '1';
// The Testing Room (its whole sandbox: spawns, god mode, teleports) has its own flag, so ALLOW_DEBUG=1 on a
// production server does not open it too.
const ALLOW_TESTROOM = !PROD || process.env.ALLOW_TESTROOM === '1';

function findRoom(
  requested: unknown,
  chapter: unknown,
  create = false,
  cp: unknown = -1,
  priv = false,
  diff: unknown = undefined,
): Room {
  const code = String(requested ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  let ch = Number.isInteger(chapter) ? (chapter as number) : -1;
  // The Testing Room (docs/testing-room.md): dev servers or ALLOW_TESTROOM=1 only (elsewhere chapter 1), and always
  // unlisted: made fresh by `create` (the lobby button, ?testroom) or joined by its code. Quick play (no code, no
  // create) never puts anyone in one, not even when it asks for chapter 99.
  if (isTestRoom(ch) && (!ALLOW_TESTROOM || (!create && !code))) ch = -1;
  const test = isTestRoom(ch);
  if (create) {
    const r = new Room(
      newCode(),
      Math.max(0, ch),
      ALLOW_DEBUG,
      Number.isInteger(cp) ? (cp as number) : -1,
      !priv && !test,
      parseDifficulty(diff),
      ALLOW_TESTROOM,
    );
    rooms.set(r.code, r);
    return r;
  }
  if (code) {
    let r = rooms.get(code);
    if (!r) {
      r = new Room(code, Math.max(0, ch), ALLOW_DEBUG, -1, !test, 'normal', ALLOW_TESTROOM);
      rooms.set(code, r);
    }
    return r;
  }
  // Quick play: any listed Normal room on the requested chapter (or any, if none asked) with a free seat, otherwise a fresh (Normal) one.
  for (const r of rooms.values())
    if (
      r.listed &&
      !r.sandbox &&
      r.difficulty === 'normal' &&
      r.players.size < MAX_PLAYERS &&
      (ch < 0 || r.chapter === ch)
    )
      return r;
  const fresh = new Room(newCode(), Math.max(0, ch), ALLOW_DEBUG);
  rooms.set(fresh.code, fresh);
  return fresh;
}

// noServer so Vite's HMR socket can share the same HTTP server in dev.
// perMessageDeflate: snapshots are JSON that repeats itself (and the last one), so they shrink ~2.5-3x. Small
// messages (input, acks) skip it. Browsers negotiate it on their own.
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 4096,
  perMessageDeflate: { threshold: 256, zlibDeflateOptions: { level: 3 }, concurrencyLimit: 16 },
});
server.on('upgrade', (req, socket, head) => {
  if ((req.url ?? '').split('?')[0] !== '/ws') {
    if (PROD) socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

const alive = new WeakMap<WebSocket, boolean>();
wss.on('connection', (ws: WebSocket) => {
  let room: Room | null = null;
  let player: Player | null = null;
  alive.set(ws, true);
  ws.on('pong', () => alive.set(ws, true));
  ws.on('message', (raw) => {
    let m: ClientMsg;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (!player || !room) {
      if (m.t !== 'j') return;
      room = findRoom(m.room, m.ch, m.create === true, m.cp, m.priv === true, m.diff);
      const name = String(m.name ?? '')
        .replace(/[^\p{L}\p{N} _-]/gu, '')
        .trim()
        .slice(0, 14);
      player = room.addPlayer(ws, name);
      if (!player) {
        ws.send(
          JSON.stringify({
            t: 'err',
            msg: `Room ${room.code} is full (${MAX_PLAYERS} players max).`,
          }),
        );
        ws.close();
      }
      return;
    }
    try {
      room.onMessage(player, m);
    } catch (e) {
      console.error('message error', e);
    }
  });
  ws.on('close', () => {
    if (!player || !room) return;
    room.removePlayer(player);
    // Testing Room bots have no socket: once no real survivor is left, the room goes (bots and all).
    if (room.abandoned()) {
      room.destroy();
      rooms.delete(room.code);
    }
  });
  ws.on('error', () => {});
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.get(ws)) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    ws.ping();
  }
}, 15000);

server.listen(PORT, () =>
  console.log(
    `Chibi Outbreak (${PROD ? 'production' : 'dev'}) running at http://localhost:${PORT}`,
  ),
);
