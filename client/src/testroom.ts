// Testing Room front-ends in the browser (docs/testing-room.md): the panel and console line for people, and
// `window.__test` for browser agents. Both send the same 'sbx' commands the headless scenarios run (server/sandbox.ts,
// shared/testcmd.ts); the server refuses them outside a dev server's Testing Room.
import { COMMANDS, parseLine } from '../../shared/testcmd';
import { BAYS, HUB, bayById, spotM } from '../../shared/testroom';
import type { ServerMsg } from '../../shared/protocol';
import type { Net } from './net';
import { t } from './i18n';

export interface TestRoomDeps {
  net: Net;
  /** A line in the kill feed. */ feed: (text: string) => void;
  /** Your survivor: where you are and which way you look (radians, as main.ts `me`). */
  me: () => {
    id: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    hp: number;
    st: number;
    pinned: boolean;
    status: number;
  };
  /** Turn your view. */ look: (yaw: number, pitch: number) => void;
  /** The client overlay (hit spheres, weak spots, server shapes) on or off. */ overlay: (
    on: boolean,
  ) => boolean;
  /** Let go of the mouse (to type or click the panel). */ unlock: () => void;
}

type Reply = Extract<ServerMsg, { t: 'sbx' }>;
const $ = (id: string) => document.getElementById(id)!;

export class TestRoomUi {
  /** In a Testing Room right now (main.ts sets it on join and leave). */
  active = false;
  private nextId = 1;
  private waiting = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>();
  private panel: HTMLElement;
  private input: HTMLInputElement;
  private out: HTMLElement;
  private flags = { god: false, overlay: false, pause: false, freeze: false };
  private history: string[] = [];
  private hi = -1;

  constructor(private readonly d: TestRoomDeps) {
    this.panel = $('testpanel');
    this.panel.innerHTML = this.html();
    this.input = this.panel.querySelector('input')!;
    this.out = this.panel.querySelector('.tlog')!;
    // Clicks on the panel stay on the panel (no pointer grab, no shot).
    for (const ev of ['mousedown', 'mouseup', 'click', 'contextmenu', 'wheel'] as const)
      this.panel.addEventListener(ev, (e) => e.stopPropagation());
    this.panel.addEventListener('click', (e) => this.onClick(e.target as HTMLElement));
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const v = this.input.value.trim();
        this.input.value = '';
        if (v) {
          this.history.unshift(v);
          this.hi = -1;
          void this.console(v);
        }
      } else if (e.key === 'Escape') this.input.blur();
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        this.hi = Math.max(
          -1,
          Math.min(this.history.length - 1, this.hi + (e.key === 'ArrowUp' ? 1 : -1)),
        );
        this.input.value = this.hi >= 0 ? this.history[this.hi] : '';
        e.preventDefault();
      }
    });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
  }

  /** Show or hide the panel (entering or leaving a Testing Room). */
  show(on: boolean): void {
    this.active = on;
    this.panel.hidden = !on;
    if (on) this.print(t('Testing Room: ` or / opens the command line, help lists the commands'));
  }
  /** The ` or / key in a Testing Room: let go of the mouse and type. */
  openConsole(slash = false): void {
    if (!this.active) return;
    this.d.unlock();
    this.input.focus();
    if (slash) this.input.value = '/';
  }
  /** An 'sbx' reply from the server. */
  reply(m: Reply): void {
    const w = this.waiting.get(m.id);
    if (!w) return;
    this.waiting.delete(m.id);
    if (m.ok) w.ok(m.out);
    else w.no(new Error(m.err ?? 'refused'));
  }

  /** Send a command; resolves with its result, rejects if the server refused it. */
  call(cmd: string, pos: unknown[] = [], opt: Record<string, unknown> = {}): Promise<unknown> {
    return this.send({ cmd, pos, opt });
  }
  /** Send a console line ('spawn charger corridor'). */
  line(text: string): Promise<unknown> {
    return this.send({ line: text });
  }
  private send(body: {
    line?: string;
    cmd?: string;
    pos?: unknown[];
    opt?: Record<string, unknown>;
  }): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((ok, no) => {
      this.waiting.set(id, { ok, no });
      setTimeout(() => {
        if (this.waiting.delete(id))
          no(new Error('no reply from the server (not a Testing Room?)'));
      }, 5000);
      this.d.net.send({ t: 'sbx', id, ...body });
    });
  }

  /** Run what was typed: client-side helpers first (help, cam, overlay), else the server. Results go to the panel log. */
  async console(text: string): Promise<void> {
    const c = parseLine(text);
    if (!c) return;
    this.print(`> ${text}`);
    if (c.cmd === 'help') {
      this.print(this.help(c.pos[0] === undefined ? '' : String(c.pos[0])));
      return;
    }
    if (c.cmd === 'cam') {
      try {
        await this.camera(String(c.pos[0] ?? 'hub'));
      } catch (e) {
        this.print(`✗ ${(e as Error).message}`);
      }
      return;
    }
    try {
      if (c.cmd === 'overlay') this.d.overlay(c.pos[0] !== false);
      const out = (await this.line(text)) as { msg?: string } | undefined;
      this.print(out?.msg ?? JSON.stringify(out));
    } catch (e) {
      this.print(`✗ ${(e as Error).message}`);
    }
  }
  /** Stand on bay `id`'s camera spot looking at its spawn spot. */
  async camera(id: string): Promise<void> {
    const bay = bayById(id);
    if (!bay) throw new Error(t('No bay {id}', { id }));
    await this.call('tp', [`${bay.id}.cam`]);
    // The 'tp' event turns you to the yaw; the pitch is yours to set (after the teleport lands).
    setTimeout(() => this.d.look(bay.cam.yaw, bay.cam.pitch), 150);
  }
  private help(cmd: string): string {
    if (cmd) {
      const d = COMMANDS[cmd];
      return d ? `${d.use} — ${t(d.help)}` : t('Unknown command {cmd}', { cmd });
    }
    return [
      ...Object.values(COMMANDS).map((d) => `${d.use} — ${t(d.help)}`),
      `cam BAY — ${t("Stand on a bay's camera spot")}`,
    ].join('\n');
  }
  private print(text: string): void {
    for (const ln of text.split('\n')) {
      const div = document.createElement('div');
      div.textContent = ln;
      this.out.append(div);
    }
    while (this.out.childElementCount > 60) this.out.firstElementChild!.remove();
    this.out.scrollTop = this.out.scrollHeight;
  }

  private onClick(el: HTMLElement): void {
    const b = el.closest('button');
    if (!b) return;
    const bay = b.dataset.bay,
      act = b.dataset.act;
    if (bay) {
      void this.camera(bay).catch((e) => this.print(`✗ ${(e as Error).message}`));
      return;
    }
    const toggle = (k: keyof TestRoomUi['flags'], line: (on: boolean) => string) => {
      this.flags[k] = !this.flags[k];
      b.classList.toggle('on', this.flags[k]);
      void this.console(line(this.flags[k]));
    };
    switch (act) {
      case 'god':
        toggle('god', (on) => `god ${on ? 'on' : 'off'}`);
        break;
      case 'overlay':
        toggle('overlay', (on) => `overlay ${on ? 'on' : 'off'}`);
        break;
      case 'pause':
        toggle('pause', (on) => (on ? 'pause' : 'resume'));
        break;
      case 'freeze':
        toggle('freeze', (on) => `freeze ${on ? 'on' : 'off'}`);
        break;
      case 'clear':
        void this.console('clear');
        break;
      case 'reset':
        void this.console('reset');
        break;
      case 'state':
        void this.console('state');
        break;
      case 'console':
        this.openConsole();
        break;
    }
  }
  private html(): string {
    const bays = [HUB, ...BAYS]
      .map(
        (b) =>
          `<button type="button" data-bay="${b.id}" title="${t(b.about)}">${t(b.name)}</button>`,
      )
      .join('');
    const act = (a: string, label: string) =>
      `<button type="button" data-act="${a}">${t(label)}</button>`;
    return (
      `<b>${t('Testing Room')}</b><div class="tbays">${bays}</div>` +
      `<div class="tacts">${act('god', 'God')}${act('overlay', 'Overlay')}${act('pause', 'Pause')}${act('freeze', 'Freeze AI')}${act('clear', 'Clear')}${act('reset', 'Reset')}${act('state', 'State')}</div>` +
      `<div class="tlog"></div><input type="text" name="testcmd" spellcheck="false" autocomplete="off" placeholder="${t('Type a command: spawn charger corridor')}">`
    );
  }
}

/**
 * `window.__test` for browser agents (chrome-devtools evaluate_script). Every call returns a Promise of the server's
 * result; `state()` is the sandbox's full state (zombies, players, pins, statuses, traps, bursts).
 */
export function testApi(ui: TestRoomUi, d: TestRoomDeps) {
  const c =
    (cmd: string) =>
    (...args: unknown[]) => {
      const last = args[args.length - 1];
      const opt =
        last && typeof last === 'object' && !Array.isArray(last)
          ? (args.pop() as Record<string, unknown>)
          : {};
      return ui.call(
        cmd,
        args.filter((a) => a !== undefined),
        opt,
      );
    };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  return {
    /** Any console line: `__test.cmd('spawn charger corridor count=2')`. */ cmd: (line: string) =>
      ui.line(line),
    /** Any command with positional args and an options object last: `__test.call('spawn', ['charger', 'corridor'], { frozen: true })`. */ call: (
      cmd: string,
      pos?: unknown[],
      opt?: Record<string, unknown>,
    ) => ui.call(cmd, pos, opt),
    spawn: c('spawn'),
    clear: c('clear'),
    reset: c('reset'),
    god: c('god'),
    give: c('give'),
    tp: c('tp'),
    hp: c('hp'),
    difficulty: c('difficulty'),
    survivors: c('survivors'),
    horde: c('horde'),
    trigger: c('trigger'),
    hazard: c('hazard'),
    freeze: c('freeze'),
    time: c('time'),
    pause: c('pause'),
    resume: c('resume'),
    tick: c('tick'),
    events: c('events'),
    state: c('state'),
    bot: c('bot'),
    quest: c('quest'),
    bays: c('bays'),
    help: c('help'),
    /** Server shapes and the client overlay together. */ overlay: (on = true) => {
      d.overlay(on);
      return ui.call('overlay', [on]);
    },
    /** Client overlay only (hit spheres, weak spots). */ overlayClient: (on = true) =>
      d.overlay(on),
    /** Stand on a bay's camera spot looking at the action (resolves once the view has turned). */ camera:
      async (bay: string) => {
        await ui.camera(bay);
        await sleep(300);
      },
    /** Your survivor as this client sees it. */ me: () => ({ ...d.me() }),
    /** Turn your view (radians; yaw 0 faces -z). */ look: (yaw: number, pitch = 0) =>
      d.look(yaw, pitch),
    /** Bay list straight from shared/testroom.ts (metres), no server needed. */ bayList: () =>
      [HUB, ...BAYS].map((b) => ({
        id: b.id,
        about: b.about,
        stand: spotM(b.stand),
        at: spotM(b.at),
        cam: { ...spotM(b.cam.at), yaw: b.cam.yaw, pitch: b.cam.pitch },
      })),
    /** Wait `secs` real seconds. */ wait: (secs: number) => sleep(secs * 1000),
    /** Poll `pred(state)` every 100 ms until true (resolves with the state) or `secs` pass (rejects). */
    until: async (pred: (s: any) => boolean, secs = 10) => {
      const end = performance.now() + secs * 1000;
      for (;;) {
        const s = await ui.call('state');
        if (pred(s)) return s;
        if (performance.now() > end) throw new Error('__test.until timed out');
        await sleep(100);
      }
    },
  };
}
