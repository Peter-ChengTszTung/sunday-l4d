// DOM heads-up display. Only touches the DOM when a value actually changes.
import { PSTATE, PLAYER, MEDS } from '../../../shared/constants';
import { t } from '../i18n';

import {
  $,
  lerpHex,
  HudStatus,
  type HudSkin,
  type QuestMark,
  type MateView,
  type HelpView,
} from '../hud-status';
export type { MateView, HelpView, SwitchView } from '../hud-status';

const symbols: Record<QuestMark, string> = {
  check: '✔',
  stop: '■',
  escort: '▶',
  warning: '!',
  drum: '🛢',
  coupling: '🛢',
  gate: '',
  timer: '!',
  noise: '·',
  alert: '▲',
  wheel: '◎',
  sheep: '🐑',
};
const skin: HudSkin = {
  mark(key, el) {
    const text = key ? symbols[key] : '';
    el.textContent = text;
    el.hidden = !text;
  },
  check: (inline) => (inline ? '✔ ' : '✔'),
  empty: '○ ',
  noise: [0x7ddc6a, 0xffd43b, 0xff4d5e, '#ff4d5e'],
  score: 'span',
};

export class Hud extends HudStatus {
  private readonly details = {
    hpbar: $('hpbar'),
    hptext: $('hptext'),
    throwname: $('throwname'),
    throwkey: $('throwkey'),
    wname: $('wname'),
    slots: $('slots'),
    radiowho: $('radiowho'),
    radioline: $('radioline'),
  };
  protected readonly captions = {
    open: (who: string, text: string) => {
      this.details.radiowho.textContent = who;
      this.details.radioline.textContent = text;
    },
  };

  protected result(won: boolean, title: string, kills: number, time: string) {
    this.el.endtitle.textContent = won ? title || t('Chapter complete!') : t('Squad wiped…');
    this.el.endtitle.style.color = won ? '#2f9e44' : '#c92a4b';
    this.el.endstats.textContent = t('{kills} zombies bonked in {time}', {
      kills,
      time,
    });
  }
  constructor() {
    super(skin);
    this.bindControls();
  }
  private hurtT = 0;
  private dirT = 0;
  private gooT = 0;
  private gasT = 0;

  show(on: boolean): void {
    this.el.hud.hidden = !on;
  }
  private mutedTag: HTMLElement | null = null;
  /** A small persistent "Sound off (M)" tag under the room button while muted, so silence is never a mystery. */
  setMuted(on: boolean): void {
    if (!this.mutedTag) {
      if (!on) return;
      const e = (this.mutedTag = document.createElement('div'));
      e.className = 'outlined';
      e.textContent = `${t('Sound off')} (M)`;
      Object.assign(e.style, {
        position: 'absolute',
        top: '52px',
        right: '14px',
        fontSize: '13px',
        opacity: '0.85',
      });
      this.el.hud.append(e);
    }
    this.mutedTag.hidden = !on;
  }

  /** `diff`: difficulty label (English), shown unless Normal. */
  setRoom(code: string, diff = 'Normal'): void {
    const b = this.el.room,
      label =
        t('Room {code}', { code }) +
        (diff === 'Normal' ? '' : ` · ${t(diff)}`) +
        ` · ${t('copy invite')}`;
    b.textContent = label;
    b.onclick = () => {
      void navigator.clipboard?.writeText(location.href).then(() => {
        b.textContent = t('Invite link copied!');
        setTimeout(() => {
          b.textContent = label;
        }, 1600);
      });
    };
  }

  /**
   * The medical tray: one chip per kind carried (`counts` in MEDS order) with how many; `sel` is the one Q uses,
   * and it wears the Q badge. With more than one kind carried a Z chip shows how to switch.
   */
  setMeds(counts: readonly number[], sel: number): void {
    this.set('meds', `${counts.join(',')}|${sel}`, () => {
      const kinds = counts.filter((n) => n > 0).length;
      this.el.meds.hidden = kinds === 0;
      this.el.meds.innerHTML =
        MEDS.map((m, k) =>
          counts[k] > 0
            ? `<div class="med${k === sel ? ' sel' : ''}" data-k="${k}" title="${t(m.name)}">${m.icon}${counts[k] > 1 ? `<b>${counts[k]}</b>` : ''}${k === sel ? '<small>Q</small>' : ''}</div>`
            : '',
        ).join('') + (kinds > 1 ? '<div class="medkey">Z</div>' : '');
    });
  }

  /** `armor` of `armorMax` vest points left; `throwable`: what G throws and what else is carried ('' = nothing); `throwKey`: the key hint on its chip. */
  setHealth(hp: number, st: number, armor = 0, armorMax = 1, throwable = '', throwKey = 'G'): void {
    const shown = Math.max(0, Math.min(PLAYER.hp, hp));
    this.set('hp', `${shown}|${st}`, () => {
      this.details.hpbar.style.width = `${shown}%`;
      this.details.hpbar.style.background =
        st === PSTATE.DOWN
          ? 'var(--pink)'
          : shown > 60
            ? 'var(--green)'
            : shown > 30
              ? 'var(--yellow)'
              : 'var(--pink)';
      this.details.hptext.textContent =
        st === PSTATE.DOWN
          ? t('DOWN! {hp}', { hp: shown })
          : st === PSTATE.DEAD
            ? t('OUT')
            : String(shown);
    });
    const ar = Math.max(0, Math.min(armorMax, armor));
    this.set('ar', String(ar), () => {
      this.el.armor.hidden = ar <= 0;
      this.el.armorbar.style.width = `${(ar / armorMax) * 100}%`;
    });
    this.set('th', `${throwable}|${throwKey}`, () => {
      this.el.throwable.hidden = !throwable;
      this.details.throwname.textContent = throwable;
      this.details.throwkey.textContent = throwKey;
    });
    // Low health keeps a faint red edge on screen.
    const base = st === PSTATE.ALIVE && shown < 35 ? 0.35 : st === PSTATE.DOWN ? 0.5 : 0;
    this.set('vig', Math.max(base, this.hurtT > 0 ? 0.9 : 0).toFixed(2), (v) => {
      this.el.vignette.style.opacity = v;
    });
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
      this.details.wname.textContent = reloading ? `${name} · ${t('reloading…')}` : name;
      this.el.ammo.classList.toggle('bubble', kind === 'bubble');
    });
    this.set('mag', endless ? '∞' : String(mag), (v) => {
      this.el.mag.textContent = v;
    });
    this.set('res', endless || reserve < 0 ? '' : String(reserve), (v) => {
      this.el.reserve.textContent = !v ? '' : Number.isFinite(reserve) ? `/ ${v}` : '/ ∞';
    });
    this.set('low', String(!endless && mag <= magSize * 0.25), (v) => {
      this.el.acount.classList.toggle('low', v === 'true');
    });
    const heatPct = heat01 < 0 ? -1 : Math.round(Math.max(0, Math.min(1, heat01)) * 100);
    this.set('heat', String(heatPct), () => {
      this.el.aheat.hidden = heatPct < 0;
      if (heatPct < 0) return;
      const t0 = heatPct / 100;
      this.el.aheatfill.style.setProperty('--p', `${heatPct}%`);
      this.el.aheatfill.style.setProperty(
        '--heat-c',
        t0 < 0.5
          ? lerpHex(0x39c5bb, 0xffd43b, t0 / 0.5)
          : lerpHex(0xffd43b, 0xff4d5e, (t0 - 0.5) / 0.5),
      );
    });
    this.set('slots', `${primary}|${sidearm}|${melee}|${throws.join('|')}|${slot}`, () => {
      const cell = (n: number, label: string) => {
        const s = document.createElement('span');
        if (slot === n) s.className = 'on';
        s.textContent = `${n} ${label || '—'}`;
        return s;
      };
      this.details.slots.replaceChildren(
        cell(1, primary),
        cell(2, sidearm),
        ...(melee ? [cell(3, melee)] : []),
        ...throws.flatMap((label, k) => (label ? [cell(4 + k, label)] : [])),
      );
    });
  }

  setTeam(mates: MateView[]): void {
    const key = mates
      .map((m) => `${m.id}:${m.name}:${m.hp}:${m.st}:${m.respawn}:${m.act}`)
      .join('|');
    this.set('team', key, () => {
      this.el.team.replaceChildren(
        ...mates.map((m) => {
          const d = document.createElement('div');
          d.className = `mate ${m.st === PSTATE.DOWN ? 'down' : m.st === PSTATE.DEAD ? 'dead' : ''}`;
          const n = document.createElement('div');
          n.style.color = m.color;
          n.textContent =
            m.st === PSTATE.DOWN
              ? t('{who} — needs help!', { who: m.name })
              : m.st === PSTATE.DEAD
                ? m.respawn < 0
                  ? t('{who} — rescue at the safe room', { who: m.name })
                  : t('{who} — back in {s}s', { who: m.name, s: m.respawn })
                : m.name;
          const bar = document.createElement('div');
          bar.className = 'bar';
          const fill = document.createElement('i');
          fill.style.width = `${Math.max(0, Math.min(100, m.hp))}%`;
          if (m.act) {
            const a = document.createElement('span');
            a.className = 'act';
            a.textContent = m.act;
            n.append(a);
          }
          bar.append(fill);
          d.append(n, bar);
          return d;
        }),
      );
    });
  }

  /** Help markers, one per entry (pooled elements; text and classes only touched when they change). */
  private readonly helpEls: HTMLElement[] = [];
  help(list: HelpView[]): void {
    const box = this.el.helps,
      bw = box.clientWidth,
      bh = box.clientHeight;
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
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
      // On an edge, the text goes on the screen's side of the badge (nearest edge: left, right, top, bottom), so it isn't cut off.
      let side = '';
      if (v.edge) {
        const l = v.x,
          r = bw - v.x,
          tp = v.y,
          bt = bh - v.y,
          m = Math.min(l, r, tp, bt);
        side = m === l ? ' edge-l' : m === r ? ' edge-r' : m === tp ? ' edge-t' : ' edge-b';
      }
      const cls = `help${v.held ? ' held' : ''}${v.helped ? ' helped' : ''}${v.edge ? ' edge' : ''}${side}`;
      if (e.className !== cls) e.className = cls;
      const [icon, name, dist] = e.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
      const ic = v.held ? '!' : '✚';
      if (icon.textContent !== ic) icon.textContent = ic;
      if (name.textContent !== v.name) {
        name.textContent = v.name;
        name.style.color = v.color;
      }
      const d = `${v.tip ? `${v.tip} · ` : ''}${Math.round(v.dist)} m${v.vert > 0 ? ' ▲' : v.vert < 0 ? ' ▼' : ''}`;
      if (dist.textContent !== d) dist.textContent = d;
      e.style.transform = `translate(${v.x.toFixed(0)}px, ${v.y.toFixed(0)}px)`;
      e.hidden = false;
    }
    for (let i = list.length; i < this.helpEls.length; i++) this.helpEls[i].hidden = true;
  }

  get noteOpen(): boolean {
    return !this.el.notecard.hidden;
  }

  prompt(html: string | null): void {
    this.set('prompt', html ?? '', (v) => {
      this.el.prompt.hidden = !v;
      this.el.prompt.innerHTML = v;
    });
  }

  hitmark(head: boolean, kill: boolean, dull = false): void {
    const h = this.el.hitmark;
    h.style.setProperty('--c', kill ? '#ff5d8f' : head ? '#ffd43b' : dull ? '#9aa5b1' : '#ffffff');
    h.classList.remove('on');
    void h.offsetWidth;
    h.classList.add('on');
  }

  /** `angle` is clockwise radians from straight ahead. */
  hurt(angle: number): void {
    this.hurtT = 0.3;
    this.dirT = 0.9;
    this.el.dmgdir.style.transform = `rotate(${angle}rad)`;
    this.el.dmgdir.style.opacity = '1';
  }
  /**
   * A Puffer burst nearby: a yellow wash over the view, `k` (0..1) as thick as it is close. A page overlay
   * rather than full-screen particles (those are shrunk near the eye, see gfx.ts NEAR_VS), so it costs no GPU fill.
   */
  gas(k: number): void {
    if (k <= 0) return;
    this.gasT = 0.35 + 0.9 * k;
    this.el.gas.style.transition = 'opacity 0.08s';
    this.el.gas.style.opacity = String(
      Math.min(1, Math.max(Number(this.el.gas.style.opacity) || 0, k)),
    );
  }
  goo(): void {
    this.gooT = 4;
    this.el.goo.style.transition = 'opacity 0.1s';
    this.el.goo.style.opacity = '1';
  }

  update(dt: number): void {
    this.hurtT -= dt;
    this.advance(dt);
    if (this.dirT > 0) {
      this.dirT -= dt;
      if (this.dirT <= 0) this.el.dmgdir.style.opacity = '0';
    }
    if (this.gasT > 0) {
      this.gasT -= dt;
      if (this.gasT <= 0) {
        this.el.gas.style.transition = 'opacity 1.4s';
        this.el.gas.style.opacity = '0';
      }
    }
    if (this.gooT > 0) {
      this.gooT -= dt;
      if (this.gooT <= 1.2) {
        this.el.goo.style.transition = 'opacity 1.2s';
        this.el.goo.style.opacity = '0';
      }
    }
  }
}
