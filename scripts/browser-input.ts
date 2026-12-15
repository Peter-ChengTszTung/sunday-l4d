// A single WebDriver BiDi pointer click in a new local Firefox profile.
// Use the browser's published port and the exact, per-run loopback path.
// Leave autoplay permissions and installed profiles alone.
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';

interface Context {
  context: string;
  url: string;
}
export async function clickInFirefox(port: number, route: string, x: number, y: number) {
  assert(
    Number.isInteger(port) && port > 0 && port <= 65535,
    'Firefox did not provide an input port',
  );
  assert(/^\/audit-[a-f0-9-]+$/.test(route));
  assert([x, y].every((v) => Number.isInteger(v) && v >= 0 && v < 16384));
  const socket = new WebSocket('ws://127.0.0.1:' + port + '/session');
  const signal = AbortSignal.timeout(12500);
  let id = 0;
  async function command(method: string, params: object) {
    const answer = once(socket, 'message', { signal });
    socket.send(JSON.stringify({ id: ++id, method, params }));
    const [msg] = await answer;
    const reply = JSON.parse(String(msg));
    assert.equal(reply.id, id, method);
    assert.equal(reply.type, 'success', method + ' ' + reply.message);
    return reply.result;
  }
  try {
    await once(socket, 'open', { signal });
    await command('session.new', { capabilities: { alwaysMatch: {} } });
    const { contexts }: { contexts: Context[] } = await command('browsingContext.getTree', {
      maxDepth: 0,
    });
    const app = contexts.find((t) => {
      const u = new URL(t.url);
      return u.hostname === '127.0.0.1' && u.pathname === route;
    });
    assert(app, 'Private game page missing');
    await command('input.performActions', {
      context: app.context,
      actions: [
        {
          type: 'pointer',
          id: 'mouse',
          parameters: { pointerType: 'mouse' },
          actions: [
            { type: 'pointerMove', x, y, duration: 40 },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerUp', button: 0 },
          ],
        },
      ],
    });
  } finally {
    socket.close();
  }
}
