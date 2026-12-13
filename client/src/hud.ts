// DOM heads-up display. Only touches the DOM when a value actually changes.
import {
  role,
  treatments,
  attachKit,
  compartments,
  armament,
  condition,
  throwable as throwSlot,
} from './realism/ui/kit';
import { mountMission, chapterBrief, cue, instructions, bearing } from './realism/ui/mission';
import { type Icon, icon, node } from './realism/ui/symbols';
import { Nameplate } from './realism/ui/nameplate';
import { Captions } from './realism/ui/captions';
import { Distress } from './realism/distress';
import { PSTATE, PLAYER } from '../../shared/constants';
import { WAYFIND } from '../../shared/wayfind';
import { t } from './i18n';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const RING_LEN = 163.4;

function lerpHex(a: number, b: number, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/** `act`: what their hands are busy with ('Reloading', a med's name, 'Reviving'; '' = nothing). */
export interface MateView {
  id: number;
  name: string;
  color: string;
  hp: number;
  st: number;
  respawn: number;
  act: string;
}
/**
 * A teammate who needs help, as a screen marker: where (CSS px; `edge` = clamped to the screen edge), how far (m),
 * a storey above (1) or below (-1), `held` (pinned, lassoed, swallowed, under a sheet) rather than down,
 * `helped`: someone is reviving them, and `tip`: what to do about it when that is not obvious ('SHOVE' for an
 * Under-Bed's victim; '' = nothing), shown with the distance.
 */
export interface HelpView {
  id: number;
  name: string;
  color: string;
  x: number;
  y: number;
  dist: number;
  edge: boolean;
  vert: number;
  held: boolean;
  helped: boolean;
  tip: string;
}
/** One switch of a split step for `Hud.split`: its short name, who is holding it ('' = nobody), hold progress 0-1, and `done`: thrown. */
export interface SwitchView {
  name: string;
  who: string;
  p: number;
  done: boolean;
}

export class Hud {
  private el = {
    hud: $('hud'),
    meds: $('meds'),
    armor: $('armor'),
    armorbar: $('armorbar'),
    throwable: $('throwable'),
    mag: $('mag'),
    reserve: $('reserve'),
    acount: $('acount'),
    aheat: $('aheat'),
    aheatfill: $('aheatfill'),
    team: $('team'),
    feed: $('feed'),
    banner: $('banner'),
    prompt: $('prompt'),
    ring: $('ring'),
    ringfg: document.getElementById('ringfg') as unknown as SVGCircleElement,
    ringlabel: $('ringlabel'),
    hitmark: $('hitmark'),
    vignette: $('vignette'),
    goo: $('goo'),
    gas: $('gas'),
    dmgdir: $('dmgdir'),
    objective: $('objective'),
    holdout: $('holdout'),
    room: $<HTMLButtonElement>('room'),
    crosshair: $('crosshair'),
    spectate: $('spectate'),
    end: $('end'),
    endtitle: $('endtitle'),
    endstats: $('endstats'),
    endboard: $('endboard'),
    pause: $('pause'),
    endnext: $('endnext'),
    waypoint: $('waypoint'),
    wayhint: $('wayhint'),
    waycd: $('waycd'),
    waysecs: $('waysecs'),
    wayring: document.querySelector('#waycd .fg') as SVGCircleElement,
    pausekeys: $('pausekeys'),
    helps: $('helps'),
    wpdist: $('wpdist'),
    radio: $('radio'),
    intro: $('intro'),
    introch: $('introch'),
    introtitle: $('introtitle'),
    introsub: $('introsub'),
    introtext: $('introtext'),
    notecard: $('notecard'),
    notetitle: $('notetitle'),
    notetext: $('notetext'),
    quest: $('quest'),
    buzz: $('buzz'),
    scope: $('scope'),
    qicon: $('qicon'),
    qtext: $('qtext'),
    qnum: $('qnum'),
    qbar: $('qbar'),
    qpips: $('qpips'),
    qsplit: $('qsplit'),
    qsw0: $('qsw0'),
    qsw1: $('qsw1'),
    qwin: $('qwin'),
    carry: $('carry'),
    carryname: $('carryname'),
    carryrule: $('carryrule'),
    carrydrop: $('carrydrop'),
    rooted: $('rooted'),
    roottitle: $('roottitle'),
    rootshoot: $('rootshoot'),
    rootfree: $('rootfree'),
    buzzs: $('buzzs'),
    endch: $('endch'),
    ammo: $('ammo'),
  };
  private readonly captions = new Captions();
  constructor() {
    attachKit();
    mountMission();
    this.captions.watch();
    // Touch: tap a medical item's chip to make it the one HEAL uses (the chips take touches only in touch mode: style.css).
    this.el.meds.addEventListener('pointerdown', (e) => {
      const chip = (e.target as HTMLElement).closest<HTMLElement>('.med');
      if (chip?.dataset.k) {
        e.preventDefault();
        this.onMedPick?.(Number(chip.dataset.k));
      }
    });
    // Touch: tap the throwable chip to cycle which throwable G / THROW throws.
    this.el.throwable.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onThrowCycle?.();
    });
  }
  /** A medical item's chip was tapped (touch): its MEDS index. Wired by main.ts. */
  onMedPick: ((k: number) => void) | null = null;
  /** The throwable chip was tapped (touch): cycle active throwable kind. Wired by main.ts. */
  onThrowCycle: (() => void) | null = null;
  private radioQ: [string, string][] = [];
  private radioT = 0;
  private introT = 0;
  private last: Record<string, string> = {};
  private readonly distress = new Distress(this.el);

  private set(key: string, value: string, apply: (v: string) => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply(value);
  }

  readonly gear = role;
  show(on: boolean): void {
    this.el.hud.hidden = !on;
    if (!on) {
      this.distress.clear();
      this.el.banner.classList.remove('on');
      this.el.feed.replaceChildren();
      this.el.intro.hidden = true;
      this.introT = 0;
      $('briefing').hidden = true;
      this.radio([], true);
      clearTimeout(this.inviteTimer);
    }
  }
  private mutedTag: HTMLElement | null = null;
  /** A small persistent "Sound off (M)" tag under the room button while muted, so silence is never a mystery. */
  setMuted(on: boolean): void {
    if (!this.mutedTag) {
      if (!on) return;
      const e = (this.mutedTag = document.createElement('div'));
      e.id = 'silent';
      e.append(icon('mute'), node('span', '', t('Sound off') + ' (M)'));
      this.el.room.after(e);
    }
    this.mutedTag.hidden = !on;
  }
  /** Show or hide the pause card. */
  pause(on: boolean): void {
    if (this.el.pause.hidden === !on) return;
    if (on) this.pauseAt = performance.now();
    // The key list is the lobby's, copied in once (after the page has been translated).
    const keys = this.el.pausekeys.querySelector('.keys')!;
    if (on && !keys.childElementCount)
      for (const k of document.querySelectorAll('#lobby .keys > span'))
        keys.append(k.cloneNode(true));
    this.el.pause.hidden = !on;
  }
  /** When the pause card last opened (performance.now() ms). */
  pauseAt = 0;

  private inviteTimer = 0;
  /** The pause screen makes the invite accessible even with pointer lock. */
  setRoom(code: string, diff = 'Normal'): void {
    clearTimeout(this.inviteTimer);
    const room = this.el.room,
      invite = $<HTMLButtonElement>('pauseinvite');
    const caption = invite.querySelector('span')!;
    const label = t('Room {code}', { code }) + (diff === 'Normal' ? '' : ' · ' + t(diff));
    const reset = () => {
      room.replaceChildren(icon('squad'), node('span', '', label));
      caption.textContent = t('Copy invite link') + ' · ' + code;
    };
    reset();
    invite.hidden = false;
    const display = (message: string) => {
      if (room.onclick !== copy) return;
      clearTimeout(this.inviteTimer);
      room.textContent = caption.textContent = message;
      this.inviteTimer = window.setTimeout(reset, 2050);
    };
    function copy() {
      const fallback = () => display(label);
      if (!navigator.clipboard) {
        fallback();
        return;
      }
      void navigator.clipboard
        .writeText(location.href)
        .then(() => display(t('Invite link copied!')), fallback);
    }
    room.onclick = invite.onclick = copy;
  }

  /**
   * The medical tray: one chip per kind carried (`counts` in MEDS order) with how many; `sel` is the one Q uses,
   * and it wears the Q badge. With more than one kind carried a Z chip shows how to switch.
   */
  setMeds(counts: readonly number[], sel: number): void {
    this.set('meds', `${counts.join(',')}|${sel}`, () => {
      treatments(counts, sel);
    });
  }

  /** `armor` of `armorMax` vest points left; `throwable`: what G throws and what else is carried ('' = nothing); `throwKey`: the key hint on its chip. */
  setHealth(hp: number, st: number, armor = 0, armorMax = 1, throwable = '', throwKey = 'G'): void {
    const shown = Math.max(0, Math.min(PLAYER.hp, hp));
    this.set('hp', `${shown}|${st}`, () => {
      condition(shown, st);
    });
    const ar = Math.max(0, Math.min(armorMax, armor));
    this.set('ar', ar + '|' + armorMax, () => {
      this.el.armor.hidden = ar <= 0;
      this.el.armor.querySelector('b')!.textContent = String(ar);
      this.el.armor.setAttribute('aria-valuemax', String(armorMax));
      this.el.armor.setAttribute('aria-valuenow', String(ar));
      this.el.armorbar.style.width = `${(ar / armorMax) * 100}%`;
    });
    this.set('th', `${throwable}|${throwKey}`, () => {
      throwSlot(throwable, throwKey);
    });
    this.distress.health(shown, st);
  }

  /**
   * `primary` / `sidearm` / `melee` name the slots ('' = empty); `slot` is the one in hand (1-3).
   * A close-in weapon has no ammo: pass `mag` = Infinity. `reserve` < 0 shows none (a throwable: `mag` is how many).
   * `throws[k]`: label of throwable slot 4 + k ('' = none carried).
   */
  setAmmo(
    name: string,
    mag: number,
    reserve: number,
    magSize: number,
    reloading: boolean,
    primary: string,
    slot: number,
    sidearm = t('sidearm'),
    melee = '',
    throws: string[] = [],
    kind = '',
    heat01 = -1,
  ): void {
    const endless = !Number.isFinite(mag);
    this.set('wn', name + reloading + kind, () => {
      armament(name, kind, reloading);
    });
    this.set('mag', endless ? '∞' : String(mag), (v) => {
      this.el.mag.textContent = v;
    });
    this.set('res', endless || reserve < 0 ? '' : String(reserve), (v) => {
      this.el.reserve.textContent = !v ? '' : Number.isFinite(reserve) ? v : '∞';
    });
    this.set('low', String(!endless && mag <= magSize * 0.25), (v) => {
      this.el.acount.classList.toggle('low', v === 'true');
    });
    const heatPct = heat01 < 0 ? -1 : Math.round(Math.max(0, Math.min(1, heat01)) * 100);
    this.set('heat', String(heatPct), () => {
      this.el.aheat.hidden = heatPct < 0;
      if (heatPct < 0) return;
      this.el.aheat.setAttribute('aria-valuenow', String(heatPct));
      const t0 = heatPct / 100;
      this.el.aheatfill.style.setProperty('--p', `${heatPct}%`);
      this.el.aheatfill.style.setProperty(
        '--heat-c',
        t0 < 0.5
          ? lerpHex(0x9edbce, 0xf0b65f, t0 / 0.5)
          : lerpHex(0xf0b65f, 0xff6543, (t0 - 0.5) / 0.5),
      );
    });
    this.set('slots', `${primary}|${sidearm}|${melee}|${throws.join('|')}|${slot}`, () => {
      compartments([primary, sidearm, melee, ...throws], slot);
    });
  }

  setTeam(mates: MateView[]): void {
    const key = mates
      .map((m) => `${m.id}:${m.name}:${m.hp}:${m.st}:${m.respawn}:${m.act}:${m.color}`)
      .join('|');
    this.set('team', key, () => {
      this.el.team.classList.toggle('crowded', mates.length > 4);
      this.el.team.replaceChildren(
        ...mates.map((m) => {
          const down = m.st === PSTATE.DOWN,
            dead = m.st === PSTATE.DEAD;
          const tile = node(
            'div',
            'mate' + (down ? ' down' : dead ? ' dead' : m.hp <= 30 ? ' critical' : ''),
          );
          tile.style.setProperty('--mate', m.color);
          const n = node('b', '', m.name);
          const state = dead
            ? m.respawn < 0
              ? t('Safe room')
              : t('{s}s', { s: m.respawn })
            : down
              ? t('Help')
              : m.act;
          const current = node('span', 'act', state);
          const track = node('div', 'track');
          const fill = node('i');
          fill.style.width = Math.max(0, Math.min(100, m.hp)) + '%';
          track.append(fill);
          tile.append(icon(down ? 'rescue' : dead ? 'loss' : 'user'), n, current, track);
          tile.setAttribute(
            'aria-label',
            down
              ? t('{who} — needs help!', { who: m.name })
              : dead
                ? m.respawn < 0
                  ? t('{who} — rescue at the safe room', { who: m.name })
                  : t('{who} — back in {s}s', { who: m.name, s: m.respawn })
                : m.name + ', ' + t('Health') + ' ' + m.hp + ' ' + state,
          );
          return tile;
        }),
      );
    });
  }

  /** Help markers, one per entry (pooled elements; text and classes only touched when they change). */
  private readonly helpEls: HTMLElement[] = [];
  help(list: HelpView[], assisting = 0): void {
    if (!this.helpEls.length && !list.length) return;
    Nameplate.rescue(list);
    const box = this.el.helps,
      bw = innerWidth,
      bh = innerHeight;
    for (let i = 0; i < list.length; i++) {
      const v = list[i],
        pin = Nameplate.anchor(v.id);
      const edge = v.edge && !pin;
      let e = this.helpEls[i];
      if (!e) {
        e = document.createElement('div');
        e.append(
          document.createElement('i'),
          document.createElement('b'),
          document.createElement('span'),
        );
        box.append(e);
        this.helpEls.push(e);
      }
      // The progress readout already names the person we are helping.
      // Keep their directional cue if we turn away to cover the team.
      if (pin && v.id === assisting && v.helped) {
        e.hidden = true;
        continue;
      }
      // On an edge, the text goes on the screen's side of the badge (nearest edge: left, right, top, bottom), so it isn't cut off.
      let side = '';
      if (edge) {
        const l = v.x,
          r = bw - v.x,
          tp = v.y,
          bt = bh - v.y,
          m = Math.min(l, r, tp, bt);
        side = m === l ? ' edge-l' : m === r ? ' edge-r' : m === tp ? ' edge-t' : ' edge-b';
      }
      const cls = `help${v.held ? ' held' : ''}${v.helped ? ' helped' : ''}${edge ? ' edge' : ''}${side}`;
      if (e.className !== cls) e.className = cls;
      const [mark, name, dist] = e.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
      cue(v.held ? 'warning' : v.helped ? 'vital' : 'rescue', mark);
      if (edge) e.style.setProperty('--angle', bearing(v.x, v.y).toFixed(2) + 'rad');
      if (name.textContent !== v.name) {
        name.textContent = v.name;
        e.style.setProperty('--peer', v.color);
      }
      const d = `${v.tip ? `${v.tip} · ` : ''}${Math.round(v.dist)} m${v.vert > 0 ? ' ▲' : v.vert < 0 ? ' ▼' : ''}`;
      if (dist.textContent !== d) dist.textContent = d;
      e.style.transform = `translate(${(pin?.pinX ?? v.x).toFixed(0)}px, ${(pin ? pin.pinY - 32 : v.y).toFixed(0)}px)`;
      e.hidden = false;
    }
    for (let i = list.length; i < this.helpEls.length; i++) this.helpEls[i].hidden = true;
  }

  /** '—' (or ''): no objective right now (between maps, on the end card): the pill hides rather than show a lone dash. */
  setObjective(text: string): void {
    this.set('obj', text, (v) => {
      this.el.objective.textContent = v;
      this.el.objective.hidden = !v || v === '—';
      this.el.objective.parentElement!.hidden = this.el.objective.hidden;
    });
  }
  flashObjective(): void {
    const o = this.el.objective;
    o.classList.remove('flash');
    void o.offsetWidth;
    o.classList.add('flash');
  }

  /** Screen position (CSS px) of the quest marker, or null to hide it. `edge` = clamped because it is off-screen. */
  /** `vert`: the target is a storey above (1) or below (-1) you (multi-storey maps), shown as an arrow by the distance. */
  waypoint(x: number | null, y = 0, dist = 0, edge = false, vert = 0): void {
    const w = this.el.waypoint;
    if (x !== null && this.introT > 0.25 && Nameplate.behindBriefing(x, y)) x = null;
    this.set('wpOn', String(x !== null), () => {
      w.hidden = x === null;
    });
    if (x === null) return;
    w.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    if (edge) {
      w.style.setProperty('--angle', bearing(x, y).toFixed(2) + 'rad');
      const side = x < 55 ? 'l' : x > innerWidth - 55 ? 'r' : y < innerHeight * 0.25 ? 't' : 'b';
      if (w.dataset.side !== side) w.dataset.side = side;
    }
    this.set('wpEdge', String(edge), () => {
      w.classList.toggle('edge', edge);
    });
    const arrow = vert > 0 ? ' ▲' : vert < 0 ? ' ▼' : '';
    this.set('wpDist', `${Math.round(dist)}${arrow}`, () => {
      this.el.wpdist.textContent = `${Math.round(dist)} m${arrow}`;
    });
  }

  /**
   * The Tab wayfinder's key hint under the objective. `readyIn`: seconds until Tab works again (0 = ready now), or
   * null to hide the chip (no objective to walk to, dead, on a mounted gun). Cooling down, the chip greys and shows a
   * ring emptying round the seconds left; the ring moves in tenths of a second, the number once a second.
   */
  wayfinder(readyIn: number | null): void {
    const e = this.el,
      state = readyIn === null ? '' : readyIn > 0 ? 'cool' : 'ready';
    this.set('way', state, (v) => {
      e.wayhint.hidden = !v;
      e.wayhint.classList.toggle('cool', v === 'cool');
      e.waycd.hidden = v !== 'cool';
      document.body.classList.toggle('way-cool', v === 'cool'); // the touch button dims with it (style.css)
    });
    if (readyIn === null || readyIn <= 0) return;
    this.set('waySecs', String(Math.ceil(readyIn)), (v) => {
      e.waysecs.textContent = v;
      $('tway').dataset.seconds = v;
    });
    this.set('wayRing', String(Math.ceil(readyIn * 10)), (v) => {
      // The ring's path is 100 long (pathLength): the offset is the share of the cooldown already served.
      e.wayring.style.strokeDashoffset = String(
        100 - Math.min(100, (Number(v) * 10) / WAYFIND.cooldown),
      );
    });
  }
  /** Tab pressed while it cools down: the chip shakes its head (the countdown on it says why). */
  wayDenied(): void {
    const w = this.el.wayhint;
    w.classList.remove('nope');
    void w.offsetWidth;
    w.classList.add('nope');
  }

  /** A radio line went up (speaker, text, seconds it will show). Wired to the radio sound by main.ts. */
  onRadioLine: ((who: string, text: string, seconds: number) => void) | null = null;
  /** The radio went quiet: `cleared` when the queue was replaced/emptied mid-line rather than running out. */
  onRadioEnd: ((cleared: boolean) => void) | null = null;

  /** Queue radio/bark lines; each shows for a few seconds. `now` replaces whatever is playing (`[]` + `now` clears). */
  radio(lines: [string, string][], now = false): void {
    if (now) {
      this.radioQ = [];
      this.radioT = 0;
      if (!this.el.radio.hidden) {
        this.el.radio.hidden = true;
        this.onRadioEnd?.(true);
      }
    }
    this.radioQ.push(...lines);
  }
  private nextRadio(): void {
    const line = this.radioQ.shift(),
      was = !this.el.radio.hidden;
    this.el.radio.hidden = !line;
    if (!line) {
      if (was) this.onRadioEnd?.(false);
      return;
    }
    this.radioT = 2.6 + line[1].length * 0.05;
    this.captions.open(line[0], line[1], this.radioT);
    this.onRadioLine?.(line[0], line[1], this.radioT);
  }

  /** `chapterNo`: the chapter's number as players read it; `part` of `parts` when the chapter is more than one map ("CHAPTER 5 · PART 1 OF 2"), else 0. */
  intro(
    chapterNo: number | string,
    title: string,
    subtitle: string,
    text: string,
    part = 0,
    parts = 0,
  ): void {
    const e = this.el;
    e.introch.textContent =
      t('CHAPTER {n}', { n: chapterNo }) +
      (part ? ` · ${t('PART {p} OF {of}', { p: part, of: parts })}` : '');
    chapterBrief(title, text, e.introch.textContent);
    e.introtitle.textContent = title;
    e.introsub.textContent = subtitle;
    e.introtext.textContent = text;
    e.intro.hidden = false;
    e.intro.style.transition = '';
    e.intro.style.opacity = '';
    e.intro.style.animation = 'none';
    void e.intro.offsetWidth;
    e.intro.style.animation = '';
    this.introT = 9;
  }

  note(title: string | null, text = ''): void {
    this.el.notecard.hidden = title === null;
    if (title === null) return;
    this.el.notetitle.textContent = title;
    this.el.notetext.textContent = text;
  }
  get noteOpen(): boolean {
    return !this.el.notecard.hidden;
  }
  /**
   * The holdout timer pill. `stall`: a HoldGate has stopped the timer: its text replaces the countdown, the pill
   * turns red and pulses, and `p` (0-1, an area gate's progress) fills it, with `who` on the spot ('me': this player).
   */
  setHoldout(seconds: number, stall: { text: string; p: number; who: string } | null = null): void {
    const key = stall ? `${seconds}|${stall.text}|${stall.p}|${stall.who}` : String(seconds);
    this.set('ho', key, () => {
      const el = this.el.holdout;
      el.hidden = seconds < 0;
      el.classList.toggle('stall', !!stall);
      el.style.setProperty('--p', stall ? `${Math.round(stall.p * 100)}%` : '0%');
      el.textContent = !stall
        ? t('HOLD OUT! {s}s', { s: seconds })
        : stall.who === 'me'
          ? t("You're on it… {p}%", { p: Math.round(stall.p * 100) })
          : stall.who
            ? t('{who} is on it… {p}%', { who: stall.who, p: Math.round(stall.p * 100) })
            : stall.text;
    });
  }

  // ---- Chapter 5 (docs/ch5-contract.md): the quest panel under the objective, and the states that hold you.
  /** Which body the quest panel shows ('' = hidden): 'line' (text and an optional bar), 'escort', 'carry', 'split'. */
  private questKind(kind: string, bar: boolean): void {
    this.set('qk', `${kind}|${bar}`, () => {
      const e = this.el;
      e.quest.hidden = !kind;
      e.quest.dataset.kind = kind;
      if (kind !== 'quiet') e.quest.classList.remove('warn');
      e.hud.classList.toggle('questing', !!kind); // a passing banner drops below the taller objective stack (style.css)
      e.qbar.hidden = !bar;
      e.qpips.hidden = kind !== 'carry';
      e.qsplit.hidden = kind !== 'split';
    });
  }
  /** The panel's first line: an icon (a shape, so colour is never the only signal), the text, a number on the right; `bad`: it wants something of you (pink). */
  private questLine(icon: Icon | null, text: string, num: string, bad: boolean): void {
    this.set('ql', `${icon}|${text}|${num}|${bad}`, () => {
      const e = this.el;
      cue(icon, e.qicon);
      e.qtext.textContent = text;
      e.qnum.textContent = num;
      e.qnum.hidden = !num;
      e.quest.classList.toggle('bad', bad);
    });
  }
  private questBar(p: number): void {
    this.set('qp', String(Math.round(p * 100)), (v) => {
      this.el.quest.style.setProperty('--p', `${v}%`);
    });
  }
  /** A plain quest line: `bad` when it wants something of you, `p` (0-1) fills a bar under it (below 0: no bar). Null hides the panel. */
  quest(text: string | null, bad = false, p = -1): void {
    this.questKind(text === null ? '' : 'line', p >= 0);
    if (text === null) return;
    this.questLine(null, text, '', bad);
    this.questBar(Math.max(0, p));
  }
  /**
   * An escort leg: `text` says what the vehicle is doing (and why it has stopped), `p` (0-1) how far along the leg it is.
   * `stopped`: it waits on the team (pink, a stop square, a hatched bar); `done`: it has arrived.
   */
  escort(text: string, stopped: boolean, p: number, done = false): void {
    this.questKind('escort', true);
    this.questLine(
      done ? 'check' : stopped ? 'stop' : 'escort',
      text,
      `${Math.round(p * 100)}%`,
      stopped,
    );
    this.questBar(p);
  }
  private loadMark: Icon = 'drum';
  cargo(group?: string) {
    const next = group === 'coupling' ? 'coupling' : 'drum';
    if (this.loadMark === next) return;
    this.loadMark = next;
    this.el.carry.querySelector('i')!.replaceChildren(icon(next));
  }
  /** A carry job (a carry step, or a hold's carry gate): what to do now, and `have` of `need` delivered as pips. `urgent`: the timer is stopped for it. */
  carry(text: string, have: number, need: number, urgent = false): void {
    this.questKind('carry', false);
    this.questLine(urgent ? 'warning' : this.loadMark, text, `${have}/${need}`, urgent);
    this.set('qc', `${have}/${need}`, () => {
      this.el.qpips.replaceChildren(
        ...Array.from({ length: Math.max(0, need) }, (_, i) => {
          const e = document.createElement('i');
          if (i < have) {
            e.className = 'on';
            e.append(icon('check'));
          }
          return e;
        }),
      );
    });
  }
  /**
   * A split step: both switches side by side (who is on which, how far along, thrown or not) and, once one is thrown,
   * the seconds left to throw the other (`left` > 0) counting down between them.
   */
  split(text: string, left: number, a: SwitchView, b: SwitchView): void {
    const live = left > 0;
    this.questKind('split', false);
    this.questLine(live ? 'timer' : 'gate', text, '', live);
    this.switchChip('qs0', this.el.qsw0, a);
    this.switchChip('qs1', this.el.qsw1, b);
    this.set('qw', live ? String(Math.ceil(left)) : '', (v) => {
      this.el.qwin.textContent = v || '+';
      this.el.qwin.classList.toggle('live', !!v);
    });
  }
  private switchChip(key: string, el: HTMLElement, v: SwitchView): void {
    const pct = v.done ? 100 : Math.round(Math.max(0, Math.min(1, v.p)) * 100);
    this.set(key, `${v.name}|${v.who}|${pct}|${v.done}`, () => {
      const [name, state] = el.children as unknown as [HTMLElement, HTMLElement];
      name.textContent = v.name;
      state.textContent = v.done ? t('thrown') : v.who ? `${v.who} ${pct}%` : t('nobody on it');
      if (v.done) state.prepend(icon('check'));
      el.className = `qsw${v.done ? ' done' : v.who ? ' hold' : ''}`;
      el.style.setProperty('--p', `${pct}%`);
    });
  }
  /**
   * A carry item is on your shoulder: the card under the objective (what it is, the rules, the key that puts it
   * down) and the weapon slots you can't use struck out. `item` null: not carrying.
   */
  carrying(item: string | null): void {
    this.set('carry', item ?? '', (v) => {
      const e = this.el;
      e.carry.hidden = !v;
      e.ammo.classList.toggle('carry', !!v);
      document.body.classList.toggle('carrying', !!v);
      if (!v) return;
      e.carryname.textContent = t('CARRYING: {item}', { item: v });
      e.carryrule.textContent = t('Sidearm only · you walk slowly');
      e.carrydrop.textContent = t('put it down');
    });
  }
  /**
   * An Under-Bed has your ankles: the warning card (you can still shoot; a teammate's shove frees you) and a pink
   * edge along the bottom of the screen. `solo`: nobody is coming, so it says how you free yourself.
   */
  rooted(on: boolean, solo = false): void {
    this.set('rooted', `${on}|${solo}`, () => {
      const e = this.el;
      e.rooted.hidden = !on;
      e.hud.classList.toggle('rooted', on);
      if (!on) return;
      e.roottitle.textContent = t('ANKLES GRABBED!');
      e.rootshoot.textContent = t('You can still shoot: aim at the slippers by your feet');
      e.rootfree.textContent = solo
        ? t('Keep shooting it and it lets go')
        : t("A teammate's shove frees you");
    });
  }
  /** Espresso buzz: seconds left of `total` (0 = none). The chip drains, and blinks through the last three seconds. */
  buzz(secs: number, total = 12): void {
    const s = Math.ceil(secs);
    this.set('buzz', String(s), () => {
      const e = this.el.buzz;
      e.hidden = s <= 0;
      e.title = t('Espresso');
      this.el.buzzs.textContent = t('{s}s', { s });
      e.classList.toggle('low', s > 0 && s <= 3);
    });
    if (s > 0)
      this.set('buzzp', String(Math.round((secs / Math.max(1, total)) * 20)), (v) => {
        this.el.buzz.style.setProperty('--p', `${Number(v) * 5}%`);
      });
  }
  /** The scope overlay (looking through the Stargazer's telescope): on or off. The hip crosshair goes while it is up; the hit marker stays. */
  scope(on: boolean): void {
    this.set('scope', String(on), () => {
      this.el.scope.hidden = !on;
      this.el.hud.classList.toggle('scoped', on);
    });
  }
  /** The gun in hand has a scope (touch: the SCOPE button shows). */
  canScope(on: boolean): void {
    this.set('canScope', String(on), () => {
      document.body.classList.toggle('can-scope', on);
    });
  }
  /** A daylight map (Theme.time 'day'): HUD text gets a heavier outline and a dark backing so it reads over a bright sky and a pale road. */
  day(on: boolean): void {
    this.set('day', String(on), () => {
      this.el.hud.classList.toggle('day', on);
    });
  }

  feed(text: string): void {
    const d = document.createElement('div');
    d.textContent = text;
    this.el.feed.append(d);
    while (this.el.feed.children.length > 5) this.el.feed.firstElementChild!.remove();
    setTimeout(() => d.remove(), 6000);
  }

  /** Big centre banner. It sits where the chapter card is, so a banner fades a card still up out first (they never overlap). */
  banner(text: string, bad = false): void {
    const b = this.el.banner,
      intro = this.el.intro;
    if (this.introT > 0.25) {
      // Hold the card at its current opacity (stop the keyframes), then fade it out quickly; update() hides it.
      intro.style.opacity = getComputedStyle(intro).opacity;
      intro.style.animation = 'none';
      void intro.offsetWidth;
      intro.style.transition = 'opacity 0.25s';
      intro.style.opacity = '0';
      this.introT = 0.25;
    }
    b.textContent = text;
    b.classList.toggle('bad', bad);
    b.classList.remove('on');
    void b.offsetWidth;
    b.classList.add('on');
  }

  prompt(html: string | null): void {
    this.set('prompt', html ?? '', (v) => {
      this.el.prompt.hidden = !v;
      instructions(v);
    });
  }

  ring(frac: number | null, label = '', color = 'var(--green)'): void {
    this.set('ringOn', String(frac !== null), () => {
      this.el.ring.hidden = frac === null;
    });
    if (frac === null) return;
    this.set('ringHeld', String(Math.round(frac * 100)), (v) =>
      this.el.ring.setAttribute('aria-valuenow', v),
    );
    this.el.ringfg.style.strokeDashoffset = String(RING_LEN * (1 - Math.max(0, Math.min(1, frac))));
    this.set('ringLabel', label + color, () => {
      this.el.ringlabel.textContent = label;
      this.el.ringfg.style.stroke = color;
    });
  }

  hitmark(head: boolean, kill: boolean, dull = false): void {
    const h = this.el.hitmark;
    h.className = kill ? 'fatal' : dull ? 'plated' : head ? 'critical' : '';
    void h.offsetWidth;
    h.classList.add('on');
  }

  hurt(angle: number, damage: number, yaw: number): void {
    this.distress.hurt(angle, damage, yaw);
  }
  gas(k: number): void {
    this.distress.gas(k);
  }
  goo(): void {
    this.distress.goo();
  }

  spread(px: number): void {
    this.set('gap', px.toFixed(0), (v) => {
      this.el.crosshair.style.setProperty('--gap', `${v}px`);
    });
  }
  crosshair(on: boolean, sighted: boolean, kind = ''): void {
    this.set('ch', String(on), () => {
      this.el.crosshair.style.display = on ? '' : 'none';
    });
    this.set('sighted', String(sighted), () => {
      this.el.crosshair.classList.toggle('sighted', sighted);
    });
    this.set('chKind', kind, () => {
      this.el.crosshair.classList.toggle('bubble', kind === 'bubble');
    });
  }
  spectate(text: string | null): void {
    this.set('spec', text ?? '', (v) => {
      this.el.spectate.hidden = !v;
      this.el.spectate.textContent = v;
    });
  }

  update(dt: number, yaw = 0): void {
    this.distress.update(dt, yaw);
    if (this.radioT > 0 || this.radioQ.length) {
      this.radioT -= dt;
      if (this.radioT <= 0) this.nextRadio();
      else this.captions.update(this.radioT);
    }
    if (this.introT > 0) {
      this.introT -= dt;
      if (this.introT <= 0) this.el.intro.hidden = true;
    }
  }

  /** `where`: the chapter line over the title ("Chapter 5 · Snooze Button, part 1 of 2"; '' = none); `title`: in place of "Chapter complete!" on a win (a part of a longer chapter). */
  showEnd(
    won: boolean,
    kills: number,
    seconds: number,
    board: { name: string; kills: number }[],
    next: string,
    where = '',
    title = '',
  ): void {
    this.el.end.hidden = false;
    this.el.endnext.textContent = next;
    this.el.endch.textContent = where;
    this.el.endch.hidden = !where;
    this.el.endtitle.textContent = won ? title || t('Chapter complete') : t('Squad lost');
    this.el.end.classList.toggle('loss', !won);
    const m = Math.floor(seconds / 60),
      s = String(seconds % 60).padStart(2, '0');
    this.el.endstats.textContent = t('{kills} infected eliminated · {time}', {
      kills,
      time: `${m}:${s}`,
    });
    this.el.endboard.replaceChildren(
      ...board
        .slice()
        .sort((a, b) => b.kills - a.kills)
        .map((r) => {
          const li = document.createElement('li');
          const a = document.createElement('span'),
            b = document.createElement('b');
          a.textContent = r.name;
          b.textContent = t('{n} kills', { n: r.kills });
          li.append(a, b);
          return li;
        }),
    );
  }
  hideEnd(): void {
    this.el.end.hidden = true;
  }
  quiet(noise01: number, tripped: boolean): void {
    const p = Math.max(0, Math.min(1, noise01));
    const pct = Math.round(p * 100);
    const warn = !tripped && pct >= 80;
    this.questKind('quiet', true);
    this.questLine(
      tripped || warn ? 'warning' : 'radio',
      t(
        tripped
          ? 'WOKEN! Fight through!'
          : warn
            ? 'Noise high ({pct}%) — slow down!'
            : 'Keep quiet — crouch and hold your fire',
        { pct },
      ),
      `${pct}%`,
      tripped,
    );
    this.questBar(p);
    this.set('qwarn', `${warn}|${tripped}`, () => {
      this.el.quest.classList.toggle('warn', warn);
    });
    const bucket = tripped ? 100 : Math.round(p * 20) * 5;
    this.set('qnoiseC', `${bucket}|${tripped}`, () => {
      const t0 = bucket / 100;
      const col = tripped
        ? '#ff8060'
        : t0 < 0.5
          ? lerpHex(0x9edbce, 0xf0b65f, t0 / 0.5)
          : lerpHex(0xf0b65f, 0xff6543, (t0 - 0.5) / 0.5);
      this.el.quest.style.setProperty('--noise-c', col);
    });
  }
  ride(progress01: number, running: boolean, seated = false): void {
    const p = Math.max(0, Math.min(1, progress01));
    this.questKind('ride', running);
    this.questLine(
      'wheel',
      t(
        seated
          ? 'Dream Wheel — aim & cover!'
          : running
            ? 'Hold on — wheel climbing!'
            : 'Board Dream Wheel',
      ),
      running ? `${Math.round(p * 100)}%` : '',
      !running,
    );
    this.questBar(running ? p : 0);
  }
  sheep(litNum: number, left: number): void {
    this.questKind('sheep', false);
    this.questLine(
      'lightbulb',
      t('Counting: {n}', { n: litNum > 0 ? litNum : '—' }),
      t('{n} left', { n: left }),
      false,
    );
  }
  riding(on: boolean): void {
    this.set('riding', String(on), () => {
      document.body.classList.toggle('riding', on);
    });
  }
}
