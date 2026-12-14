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
import { icon, node } from './realism/ui/symbols';
import { Nameplate } from './realism/ui/nameplate';
import { Captions } from './realism/ui/captions';
import { Distress } from './realism/distress';
import { PSTATE, PLAYER } from '../../shared/constants';
import { t } from './i18n';

import { $, lerpHex, HudStatus, type HudSkin, type MateView, type HelpView } from './hud-status';
export type { MateView, HelpView, SwitchView } from './hud-status';

const skin: HudSkin = {
  mark(key, el) {
    cue(
      key === 'noise' ? 'radio' : key === 'alert' ? 'warning' : key === 'sheep' ? 'lightbulb' : key,
      el,
    );
  },
  check: () => icon('check'),
  empty: '',
  noise: [0x9edbce, 0xf0b65f, 0xff6543, '#ff8060'],
  score: 'b',
  brief: chapterBrief,
  cover: (x, y) => Nameplate.behindBriefing(x, y),
  edge(w, x, y) {
    w.style.setProperty('--angle', bearing(x, y).toFixed(2) + 'rad');
    const side = x < 55 ? 'l' : x > innerWidth - 55 ? 'r' : y < innerHeight * 0.25 ? 't' : 'b';
    if (w.dataset.side !== side) w.dataset.side = side;
  },
  countdown(v) {
    $('tway').dataset.seconds = v;
  },
  objective(el) {
    el.parentElement!.hidden = el.hidden;
  },
};

export class Hud extends HudStatus {
  protected readonly captions = new Captions();

  protected result(won: boolean, title: string, kills: number, time: string) {
    this.el.endtitle.textContent = won ? title || t('Chapter complete') : t('Squad lost');
    this.el.end.classList.toggle('loss', !won);
    this.el.endstats.textContent = t('{kills} infected eliminated · {time}', {
      kills,
      time,
    });
  }
  constructor() {
    super(skin);
    attachKit();
    mountMission();
    this.captions.watch();
    this.bindControls();
  }
  private readonly distress = new Distress(this.el);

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

  get noteOpen(): boolean {
    return !this.el.notecard.hidden;
  }

  cargo(group?: string) {
    const next = group === 'coupling' ? 'coupling' : 'drum';
    if (this.loadMark === next) return;
    this.loadMark = next;
    this.el.carry.querySelector('i')!.replaceChildren(icon(next));
  }

  prompt(html: string | null): void {
    this.set('prompt', html ?? '', (v) => {
      this.el.prompt.hidden = !v;
      instructions(v);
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

  update(dt: number, yaw = 0) {
    this.distress.update(dt, yaw);
    this.advance(dt);
  }
}
