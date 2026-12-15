// One dispatch for boss effects, covering both live and late-arriving
// actors. These are client reactions to server events. Renderers supply
// the actual cloth, gust, particle, ring and telegraph implementations.
import { BELL, BFX, BPART, sheepLit } from '../../shared/bosses';
import { DROOLER, ZT, ZTYPES, isPillow } from '../../shared/constants';
import type { Level } from '../../shared/level';
import type { BossCue } from './view-events';
import type { FX } from './fx';
import type { V3 } from './shots';

interface CueActor extends V3 {
  type: number;
  ry: number;
  rollOff?: [number, number];
  chibi: { slamT: number; hopT: number };
}
interface Scene {
  zeds: ReadonlyMap<number, CueActor>;
  mates: ReadonlyMap<number, V3>;
  fx: Pick<FX, 'burst' | 'poof' | 'streak' | 'puff' | 'featherPuff'>;
}
interface Reaction {
  flash: number;
  ramp: number;
}
/** What a frame needs: the camera, the level, open doors, and your own state. */
export interface BossFrame {
  cam: V3;
  level: Level;
  doors: number;
  time: number;
  /** You: id, position (y: feet), PSTATUS bits, seconds left knocked / under a sheet, and the zombie holding you (0 = none). */
  me: {
    id: number;
    x: number;
    y: number;
    z: number;
    status: number;
    kdT: number;
    sheetT: number;
    pinBy: number;
  };
}

export const HUSH = 0xc77dff,
  LILAC = 0xcdb8ff,
  GOLD = 0xffd84a,
  AMBER = 0xffb84a,
  WHITE = 0xfff8f4,
  GOO = 0x8cf07a;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const BUBBLE = 0xbfe9ff,
  GUST = 0xf4fbff,
  GUST_EDGE = 0xfff3a8;
const _a: V3 = { x: 0, y: 0, z: 0 },
  _b: V3 = { x: 0, y: 0, z: 0 };
/** A point in a zombie's frame (`f` m ahead, `up` m above its floor), into `out`. */
export function ahead(z: V3 & { ry: number }, f: number, up: number, out: V3 = _a): V3 {
  out.x = z.x - Math.sin(z.ry) * f;
  out.y = z.y + up;
  out.z = z.z - Math.cos(z.ry) * f;
  return out;
}

export abstract class BossCues<D extends Scene> {
  protected constructor(protected readonly d: D) {}
  protected abstract readonly dress: ReadonlyMap<number, Reaction>;
  protected abstract dressOf(zid: number): Reaction | undefined;
  protected abstract gust(
    zid: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    dur: number,
  ): void;
  protected abstract popBubble(at: V3): void;
  protected abstract cone(
    zid: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pulling: boolean,
    dur: number,
  ): void;
  protected abstract endCone(zid: number): void;
  protected abstract wave(x: number, y: number, z: number, speed: number, max: number): void;
  protected abstract pulse(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    dur: number,
    color: number,
    delay?: number,
    rise?: number,
  ): void;
  protected abstract fly(
    rock: boolean,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    dur: number,
    h: number,
  ): void;
  protected abstract tuck(zid: number, x: number, y: number, z: number, dur: number): void;
  protected abstract untuck(x: number, z: number): void;
  /** Survivors being dragged ('pull'): where to, and seconds left. Survivors seeing stars ('kd'): seconds left. */
  protected readonly pulls = new Map<number, { x: number; z: number; t: number }>();
  protected readonly dazed = new Map<number, number>();
  /** Bosses announced before their first snapshot: their entrance plays when they show up. */
  protected readonly arriving = new Map<number, number>();
  protected myId = 0;
  protected t = 0;
  /** Your view: the zombie you are inside (0 = none), the belly's flash and how broken it is, the acid vignette. */
  protected inside = 0;
  protected gutFlash = 0;
  protected gutBreak = 0;
  protected acid = 0;
  /** The acid vignette's level for the last sizzle's ramp, and how long it holds there (a little over one sizzle tick). */
  protected acidTo = 0;
  protected acidHold = 0;
  /** A signature boss (ZT `type`) arrived ('boss' event). main.ts already shows the banner and plays sfx.bossArrive. */
  arrive(type: number, zid: number): void {
    this.arriving.set(zid, type);
  }

  /** A boss effect ('bfx', shared/bosses.ts BFX): see BFX for what (x, y, z), `a` and `b` mean per effect. */
  fx(zid: number, fx: BossCue, x: number, y: number, z: number, a: number, b: number): void {
    const F = this.d.fx,
      zd = this.d.zeds.get(zid),
      s = zd ? ZTYPES[zd.type].scale : 2;
    const at = (dy: number): V3 => {
      _a.x = x;
      _a.y = y + dy;
      _a.z = z;
      return _a;
    };
    switch (fx) {
      // ----- Midnight Snacker
      case BFX.INHALE_WINDUP:
        this.cone(zid, x, y, z, b, false, a);
        break;
      case BFX.INHALE:
        this.cone(zid, x, y, z, b, true, a);
        break;
      case BFX.SWALLOW: {
        this.endCone(zid);
        // Gulp: everything left in the air goes down with them.
        F.burst(at((1.9 * s) / 2 + 0.6), WHITE, 10, 4, 0.14, true, 0.35, 2);
        F.poof(at(1.6), 0xffe0c0, 6, 0.4);
        const dr = this.dressOf(zid);
        if (dr) dr.flash = 1;
        if (a === this.myId) {
          this.inside = zid;
          this.gutBreak = 0;
          this.gutFlash = 1;
        }
        break;
      }
      case BFX.SPIT: {
        // Spat out where (x, y, z) is: a rope of drool from the mouth, a splat where they land.
        if (zd) {
          const m = ahead(zd, 0.5 * s, 1.0 * s, _b);
          for (let i = 0; i < 10; i++) {
            const k = i / 10;
            F.puff(
              m.x + (x - m.x) * k,
              m.y + (y + 0.4 - m.y) * k + Math.sin(k * Math.PI) * 0.5,
              m.z + (z - m.z) * k,
              rnd(-0.5, 0.5),
              rnd(0.5, 1.5),
              rnd(-0.5, 0.5),
              0xd8f7ff,
              0.14,
              0.5,
              6,
            );
          }
        }
        F.burst(at(0.3), 0xd8f7ff, 12, 4, 0.13);
        F.poof(at(0.1), 0xe8ffd0, 6, 0.3);
        if (b) {
          F.burst(at(1), GOLD, 14, 6, 0.18, true, 0.5, 3);
          this.pulse(x, y + 0.08, z, 0.4, 3, 0.4, AMBER);
        }
        if (a === this.myId) {
          this.inside = 0;
          this.gutFlash = 0;
        }
        const dr = this.dressOf(zid);
        if (dr) dr.flash = b ? 1.4 : 0.5;
        break;
      }
      case BFX.BELLY_HIT: {
        F.burst(at(0), AMBER, 4, 3.5, 0.11, true, 0.3, 4);
        F.burst(at(0), 0xffe0a0, 2, 2.5, 0.1);
        const dr = this.dressOf(zid);
        if (dr) {
          dr.flash = Math.max(dr.flash, 0.7 + b * 0.5);
          dr.ramp = b;
        }
        if (zid === this.inside) {
          this.gutFlash = Math.max(this.gutFlash, 0.6 + b * 0.4);
          this.gutBreak = b;
        }
        break;
      }
      case BFX.SLAP: {
        const p = zd ? ahead(zd, 1.0 * s, 0.9 * s) : at(1.2);
        F.burst(p, 0xffffff, 6, 5, 0.2, true, 0.3, 2);
        F.poof(p, 0xffe0c0, 4, 0.28);
        break;
      }
      // ----- Night Nurse
      case BFX.TUCK:
        this.tuck(zid, x, y, z, a);
        break;
      case BFX.TUCK_RISE: {
        this.untuck(x, z);
        F.poof(at(0.3), LILAC, 8, 0.36);
        F.burst(at(0.5), HUSH, 6, 3, 0.14, true, 0.5, -1);
        F.featherPuff(at(0.7), 5, 2, 1.4);
        this.pulse(x, y + 0.08, z, 0.3, 1.6, 0.45, HUSH);
        break;
      }
      case BFX.SHEET_THROW: {
        const from = zd ? ahead(zd, 0.3 * s, 1.25 * s, _b) : { x, y: y + 2, z };
        this.fly(false, from.x, from.y, from.z, x, y + 1.1, z, Math.max(0.15, b), 1.1);
        // Where it comes down: step out of the ring.
        this.pulse(x, y + 0.07, z, 1.6, 0.5, Math.max(0.15, b), LILAC);
        break;
      }
      case BFX.BAG_POP: {
        F.burst(at(0), HUSH, 14, 5, 0.13);
        F.burst(at(0), 0xf0d8ff, 6, 4, 0.16, true, 0.4, 3);
        F.poof(at(-0.1), LILAC, 5, 0.3);
        for (let i = 0; i < 6; i++)
          F.puff(
            x + rnd(-0.1, 0.1),
            y - 0.1,
            z + rnd(-0.1, 0.1),
            0,
            -rnd(1, 3),
            0,
            HUSH,
            0.1,
            0.6,
            9,
          ); // it pours out
        break;
      }
      case BFX.ENRAGE: {
        F.burst(at((1.9 * s) / 2 + 0.4), 0xff4d6d, 16, 6, 0.2, true, 0.6, 2);
        F.poof(at(1.6), 0xffd0d8, 10, 0.5);
        this.pulse(x, y + 0.08, z, 0.5, 4, 0.5, 0xff4d6d);
        this.pulse(x, y + 1.6, z, 0.3, 2.4, 0.4, 0xff4d6d);
        break;
      }
      // ----- Pillow Pile
      case BFX.SPLIT: {
        const k = ZTYPES[a]?.scale ?? s;
        F.featherPuff(at(0.9 * k), Math.round(22 * k), 5, 3);
        F.featherPuff(at(0.4 * k), Math.round(10 * k), 3, 2.2);
        F.poof(at(0.4 * k), 0xe4dcf8, 12, 0.45 * k);
        F.burst(at(0.8 * k), WHITE, 10, 5, 0.26);
        F.burst(at(1.0 * k), 0xffe0ec, 6, 4, 0.2, true, 0.5, 3);
        this.pulse(x, y + 0.08, z, 0.5, 2.2 * k, 0.4, LILAC);
        break;
      }
      case BFX.CRUSH: {
        F.poof(at(0.15), 0xe4dcf8, 9, 0.4, 0);
        F.burst(at(0.5), 0xffffff, 6, 4, 0.2, true, 0.35, 2);
        F.featherPuff(at(0.6), 8, 3.5, 1.8);
        this.pulse(x, y + 0.08, z, 0.6, 2.4, 0.3, WHITE);
        break;
      }
      case BFX.RELEASE: {
        F.featherPuff(at(0.7), 26, 5, 2.8);
        F.poof(at(0.3), 0xe4dcf8, 12, 0.5);
        F.burst(at(0.6), WHITE, 12, 5, 0.24);
        break;
      }
      case BFX.FEATHERS:
        F.featherPuff(at(0), b ? 9 : 4, b ? 4 : 2.6, b ? 2.6 : 1.8, b ? 0xffd9b0 : WHITE);
        if (b) F.burst(at(0), 0xff922b, 3, 3, 0.12);
        break;
      // ----- Bell Ringer
      case BFX.BELL_RAISE: {
        const dr = this.dressOf(zid);
        if (dr) dr.ramp = 0;
        break;
      }
      case BFX.BELL_SLAM: {
        if (zd) zd.chibi.slamT = 0.45;
        this.wave(x, y, z, a || BELL.ringSpeed, b || BELL.ringMax);
        F.poof(at(0.15), 0xe8dcc0, 12, 0.6);
        F.burst(at(0.4), GOLD, 14, 8, 0.24, true, 0.45, 3);
        F.burst(at(0.3), 0x8f87a8, 10, 6, 0.16);
        this.pulse(x, y + 0.1, z, 0.5, 4.5, 0.25, 0xffffff);
        const dr = this.dressOf(zid);
        if (dr) dr.ramp = 0;
        break;
      }
      case BFX.BELL_JAM: {
        const p = zd ? ahead(zd, 0.7 * s, 0.9 * s) : at(1.5);
        F.burst(p, 0xffffff, 12, 6, 0.24, true, 0.5, 2);
        F.burst(p, GOLD, 10, 5, 0.14);
        F.poof(p, 0xe8dcc0, 6, 0.4);
        this.pulse(x, y + 0.08, z, 0.4, 2.6, 0.35, GOLD);
        break;
      }
      case BFX.BELL_UNJAM: {
        const p = zd ? ahead(zd, 0.7 * s, 0.9 * s) : at(1.5);
        F.burst(p, GOLD, 8, 4, 0.16, true, 0.4, 2);
        break;
      }
      case BFX.CLAPPER_HIT: {
        F.burst(at(0), GOLD, 5, 5, 0.14, true, 0.3, 5);
        F.burst(at(0), 0xffffff, 2, 3, 0.1, true, 0.2, 0);
        const dr = this.dressOf(zid);
        if (dr) dr.flash = Math.max(dr.flash, 0.7 + b * 0.6);
        break;
      }
      case BFX.SWEEP: {
        const p = zd ? ahead(zd, 1.1 * s, 0.75 * s) : at(1.5);
        F.burst(p, 0xffffff, 8, 6, 0.22, true, 0.3, 2);
        F.poof(p, 0xe8dcc0, 5, 0.35);
        if (zd)
          for (let i = -3; i <= 3; i++) {
            const q = zd.ry + i * 0.3;
            F.streak(
              zd.x - Math.sin(q) * 1.6 * s * 0.6,
              zd.y + 0.8 * s,
              zd.z - Math.cos(q) * 1.6 * s * 0.6,
              Math.cos(q) * 9,
              0,
              -Math.sin(q) * 9,
              GOLD,
              0.9,
              0.05,
              0.22,
            );
          }
        break;
      }
      case BFX.SUMMON: {
        // The bell calls: rings of sound climbing off it, the note hanging in the air.
        const h = zd ? 1.2 * s : 2.6;
        for (let i = 0; i < 3; i++) this.pulse(x, y + h, z, 0.5, 9, 0.9, HUSH, i * 0.22, 1.2);
        F.burst(at(h), HUSH, 10, 5, 0.2, true, 0.9, -1.5);
        break;
      }
      // ----- The Snorer (docs/ch5-contract.md). His bubble is dressing (see `snorer`); the gust runs in `update`.
      case BFX.SNORE_EXHALE: {
        // One gust at a time per Snorer: a new exhale replaces what is left of the last.
        this.gust(zid, x, y, z, b, Math.max(0.2, a));
        const ux = -Math.sin(b),
          uz = -Math.cos(b);
        F.poof(
          { x: x + ux * 1.4 * s * 0.5, y: y + 0.55 * s, z: z + uz * 1.4 * s * 0.5 },
          WHITE,
          9,
          0.5,
        );
        this.pulse(x + ux * 2, y + 0.08, z + uz * 2, 0.6, 5, 0.5, GUST);
        break;
      }
      case BFX.SNORE_INHALE: {
        const dr = this.dressOf(zid);
        if (dr) {
          dr.ramp = 0;
          dr.flash = 0;
        }
        break;
      }
      case BFX.SHEEP_COUNT:
        F.burst(at(1.0), GOLD, 16, 6, 0.22);
        this.pulse(x, y + 0.08, z, 0.4, 2.8, 0.55, GOLD);
        break;
      case BFX.SHEEP_WINDUP:
        F.burst(at(0.9), b ? 0xf08fb2 : 0xffd43b, 10, 4.5, 0.16);
        this.pulse(x, y + 0.08, z, 0.3, b ? 2.4 : 1.6, 0.45, b ? 0xf08fb2 : GOLD);
        break;
      case BFX.SHEEP_HIT:
        if (b) F.burst(at(0.8), 0xf08fb2, 10, 5, 0.16);
        else F.burst(at(0.8), 0x8f93a8, 7, 5, 0.12, true, 0.25, 4);
        break;
      case BFX.SHEEP_HOP:
        if (zd) zd.chibi.hopT = 0.45;
        F.poof(at(0.2), 0xf4f0ff, 8, 0.4);
        break;
      case BFX.TF_STEAL:
        F.burst(at(1.0), GOLD, 12, 5.5, 0.16);
        F.burst(at(1.0), 0x9bf6ff, 6, 4.5, 0.14);
        this.pulse(x, y + 0.1, z, 0.3, 1.8, 0.4, GOLD);
        break;
      case BFX.TF_TRIP:
        F.burst(at(0.7), 0xffe066, 12, 5, 0.16);
        F.poof(at(0.2), 0xffd6e3, 6, 0.35);
        break;
      case BFX.TF_ESCAPE:
        F.poof(at(0.9), 0xd9c2ff, 12, 0.5);
        F.burst(at(0.9), GOLD, 8, 4, 0.14);
        this.pulse(x, y + 0.1, z, 0.2, 2.0, 0.45, 0xd9c2ff);
        break;
      case BFX.BUBBLE_HIT: {
        const dr = this.dressOf(zid);
        if (dr) dr.flash = 1;
        F.burst(at(0), BUBBLE, 4, 3.5, 0.07, false, 0.3, 6);
        F.burst(at(0), 0xffffff, 2, 3, 0.1, true, 0.25, 1);
        break;
      }
      case BFX.BUBBLE_POP: {
        const dr = this.dressOf(zid);
        if (dr) {
          dr.ramp = 0;
          dr.flash = 0;
        }
        this.popBubble(at(0));
        break;
      }
      case BFX.SNORE_ROLL: {
        // Dust all along the way from where he lies to where he will: the lane he is coming to is marked before he gets there.
        const fx0 = zd ? zd.x : x,
          fz0 = zd ? zd.z : z,
          n = Math.max(3, Math.ceil(Math.hypot(x - fx0, z - fz0) / 1.2));
        for (let i = 0; i <= n; i++)
          F.poof(
            {
              x: fx0 + ((x - fx0) * i) / n + rnd(-0.6, 0.6),
              y: y + 0.2,
              z: fz0 + ((z - fz0) * i) / n + rnd(-0.6, 0.6),
            },
            0xe8dcc0,
            4,
            0.5,
          );
        this.pulse(x, y + 0.08, z, 0.6, 1.3 * s, Math.max(0.3, a), GUST_EDGE);
        this.pulse(x, y + 0.08, z, 0.6, 1.3 * s, Math.max(0.3, a), GUST_EDGE, 0.25);
        break;
      }
      case BFX.SNORE_OFF: {
        // remotes.ts rolls his body away when the kill comes (it reads this off the Zed); here, the dust he raises going.
        if (zd) zd.rollOff = [b, a];
        F.poof(at(0.4), 0xe8dcc0, 16, 0.8);
        F.burst(at(1.2), GOLD, 10, 6, 0.18, true, 0.7, 2);
        for (let i = 1; i <= 4; i++)
          F.poof(
            { x: x - Math.sin(b) * i * 1.3, y: y + 0.2, z: z - Math.cos(b) * i * 1.3 },
            0xe8dcc0,
            4,
            0.45,
          );
        break;
      }
      case BFX.SNORE_WAKE: {
        // Car doors down the tunnel: a star and a "!" of dust over each of a few spots either side of his line.
        F.burst(at(1.6 * s * 0.5), GOLD, 6, 4, 0.14, true, 0.5, 2);
        break;
      }
      case BFX.SNORE_BLOWN:
        F.poof(at(0.5), WHITE, 7, 0.4);
        F.burst(at(1.2), GOLD, 5, 4, 0.16, true, 0.5, 1);
        break;
      // ----- The Under-Bed. (Its body, the slippers and the grab are its pose: chibi.ts.)
      case BFX.UB_GIGGLE: {
        // The tell: pink stars hopping out from under the prop, dust shaken loose.
        for (let i = 0; i < 5; i++)
          F.puff(
            x + rnd(-0.3, 0.3),
            y + 0.25,
            z + rnd(-0.3, 0.3),
            rnd(-1, 1),
            rnd(1.5, 3),
            rnd(-1, 1),
            i % 2 ? 0xff8fc4 : 0xfff06a,
            0.11,
            Math.max(0.3, a),
            4,
            0,
            true,
          );
        F.poof(at(0.12), 0xcfc8d8, 3, 0.22);
        break;
      }
      case BFX.UB_GRAB:
        F.poof(at(0.2), 0xcfc8d8, 8, 0.4);
        F.burst(at(0.3), 0xffffff, 8, 4, 0.12, true, 0.3, 2);
        break;
      case BFX.UB_OUT:
        F.poof(at(0.25), 0xcfc8d8, 10, 0.45);
        if (b) F.burst(at(0.5), GOLD, 5, 4, 0.14, true, 0.4, 2);
        break;
      case BFX.UB_HIT:
        F.burst(at(0.3), 0xb4f05a, 3, 3, 0.08);
        F.burst(at(0.3), 0xff8fc4, 2, 2.5, 0.08, true, 0.3, 2);
        break;
      default:
        fx satisfies never;
    }
  }

  /** Survivor `pid` knocked flat for `secs` (0: back up early). Yours: main.ts already lowers the camera and blocks input. */
  knockdown(pid: number, secs: number): void {
    if (secs <= 0) {
      this.dazed.delete(pid);
      return;
    }
    this.dazed.set(pid, secs);
    const m = this.d.mates.get(pid);
    if (m) {
      this.d.fx.poof({ x: m.x, y: m.y + 0.1, z: m.z }, 0xd8cfe8, 6, 0.3);
      this.d.fx.burst({ x: m.x, y: m.y + 0.6, z: m.z }, 0xffd43b, 5, 3, 0.16, true, 0.4, 2);
    }
  }

  /** You (or a teammate) are being dragged toward (x, z): air streaks. main.ts moves you. */
  pull(pid: number, x: number, z: number, _speed: number, secs: number): void {
    if (secs <= 0) this.pulls.delete(pid);
    else this.pulls.set(pid, { x, z, t: secs });
  }

  /** A Drooler's puddle is burning survivor `pid`: `ramp` 0..1 = how far its damage has built up (the 'sizzle' event). */
  sizzle(pid: number, ramp: number): void {
    const m = this.d.mates.get(pid),
      F = this.d.fx;
    // Yours: the vignette eases up to the ramp's level and holds there until the next sizzle (update), so it builds
    // over a long stand in the goo instead of flashing once a tick.
    if (pid === this.myId) {
      this.acidTo = 0.25 + ramp * 0.75;
      this.acidHold = DROOLER.tick + 0.25;
      return;
    }
    if (!m) return;
    // The longer they stand in it the harder it boils: more bubbles, then steam.
    for (let i = 0, n = 1 + Math.round(ramp * 4); i < n; i++)
      F.puff(
        m.x + rnd(-0.3, 0.3),
        m.y + 0.1,
        m.z + rnd(-0.3, 0.3),
        0,
        rnd(1, 2 + ramp * 2),
        0,
        Math.random() < 0.5 ? GOO : 0xd8ffc0,
        0.09 + ramp * 0.06,
        0.45,
        -0.4,
        1.2,
      );
    if (ramp > 0.5) F.puff(m.x, m.y + 0.5, m.z, 0, 1.4, 0, 0xf0ffe0, 0.2, 0.7, -0.3, 1.5);
  }

  /** Your own shot landed on zombie `zed` at `p` (`part`: BPART weak spot, 0 = head/body): feathers off a pillow, sparks off a bag. */
  localHit(zed: { id: number; type: number; aux?: number }, part: number, p: V3): void {
    const F = this.d.fx,
      dr = this.dress.get(zed.id);
    if (part === BPART.NONE) {
      if (isPillow(zed.type)) F.featherPuff(p, 3, 2.4, 1.6);
      else if (zed.type === ZT.SHEEP && !sheepLit(zed.aux ?? 0)) {
        F.burst(p, 0x8f93a8, 4, 4, 0.08, true, 0.22, 4);
        F.burst(p, 0xfff1a8, 2, 3, 0.06, true, 0.18, 2);
      }
      return;
    }
    if (part === BPART.CLAPPER) {
      F.burst(p, GOLD, 5, 4, 0.12, true, 0.3, 4);
      if (dr) dr.flash = Math.max(dr.flash, 0.8);
    } else if (part === BPART.BELLY) {
      F.burst(p, AMBER, 4, 3, 0.12, true, 0.3, 4);
      if (dr) dr.flash = Math.max(dr.flash, 0.8);
      if (zed.id === this.inside) this.gutFlash = Math.max(this.gutFlash, 0.7);
    } else {
      F.burst(p, HUSH, 4, 3, 0.1, true, 0.3, 4);
      F.puff(p.x, p.y, p.z, 0, -1.5, 0, HUSH, 0.08, 0.4, 9);
    }
  }
}

// Timed warnings and their progress are part of the session. Copy just
// the numeric cues when replacing a view, never entities or materials.
interface Timed extends V3 {
  t: number;
  dur: number;
}
interface PulseCue {
  ent: { getPosition(): V3 };
  t: number;
  dur: number;
  color: number;
  r0: number;
  r1: number;
  rise: number;
}
interface WaveCue extends V3 {
  live: boolean;
  r: number;
  speed: number;
  max: number;
  dust: number;
}
interface ConeCue extends Timed {
  zid: number;
  yaw: number;
  pulling: boolean;
  acc: number;
}
interface GustCue extends Timed {
  id: number;
  yaw: number;
}
interface FlightCue {
  rock: boolean;
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  t: number;
  dur: number;
  h: number;
}
interface DressCue extends Reaction {
  heaveT: number;
  heave: number;
  emit: number;
  rock?: unknown;
  flash2?: number;
}

export abstract class BossTimelines<D extends Scene> extends BossCues<D> {
  protected abstract readonly dress: ReadonlyMap<number, DressCue>;
  protected abstract dressOf(zid: number): DressCue | undefined;
  protected abstract readonly pulses: readonly PulseCue[];
  protected abstract readonly waves: readonly WaveCue[];
  protected abstract readonly cones: readonly ConeCue[];
  protected abstract readonly gusts: readonly GustCue[];
  protected abstract readonly beams: readonly (Timed & { zid: number })[];
  protected abstract readonly flights: readonly FlightCue[];
  protected abstract readonly cloths: ReadonlyMap<number, { t: number; secs: number }>;
  abstract sheet(pid: number, secs: number, by: number, resuming?: boolean): void;
  abstract heave(zid: number, secs: number, resuming?: boolean): void;

  capture() {
    const { myId, t, inside, gutFlash, gutBreak, acid, acidTo, acidHold } = this;
    return {
      self: { myId, t, inside, gutFlash, gutBreak, acid, acidTo, acidHold },
      dazed: [...this.dazed],
      arriving: [...this.arriving],
      pulls: Array.from(this.pulls, ([pid, v]) => ({ pid, ...v })),
      dress: Array.from(this.dress, ([id, { heaveT, heave, rock, emit, flash, ramp, flash2 }]) => ({
        id,
        lifting: !!rock,
        heaveT,
        heave,
        emit,
        flash,
        ramp,
        flash2,
      })),
      pulses: this.pulses.map(({ ent, t, dur, r0, r1, rise, color }) => {
        const { x, y, z } = ent.getPosition();
        return { x, y, z, t, dur, r0, r1, rise, color };
      }),
      waves: this.waves
        .filter((w) => w.live)
        .map(({ x, y, z, r, speed, max, dust }) => ({ x, y, z, r, speed, max, dust })),
      cones: this.cones.map(({ zid, x, y, z, yaw, t, dur, pulling, acc }) => ({
        zid,
        x,
        y,
        z,
        yaw,
        t,
        dur,
        pulling,
        acc,
      })),
      gusts: this.gusts.map(({ id, x, y, z, yaw, t, dur }) => ({ id, x, y, z, yaw, t, dur })),
      beams: this.beams.map(({ zid, x, y, z, t, dur }) => ({ zid, x, y, z, t, dur })),
      flights: this.flights.map(({ rock, x0, y0, z0, x1, y1, z1, t, dur, h }) => ({
        rock,
        x0,
        y0,
        z0,
        x1,
        y1,
        z1,
        t,
        dur,
        h,
      })),
      cloths: Array.from(this.cloths, ([pid, { t, secs }]) => ({ pid, t, secs })),
    };
  }
  /** Rebuild into a fresh scene, once the remote rig table has been restored. */
  restore(state: ReturnType<BossTimelines<D>['capture']>) {
    Object.assign(this, state.self);
    for (const [pid, t] of state.dazed) this.dazed.set(pid, t);
    for (const [zid, type] of state.arriving) this.arriving.set(zid, type);
    for (const { pid, ...v } of state.pulls) this.pulls.set(pid, v);
    for (const { id, lifting, ...v } of state.dress) {
      const dr = this.dressOf(id);
      if (!dr) continue;
      if (lifting) this.heave(id, v.heave, true);
      Object.assign(dr, v);
    }
    for (const { x, y, z, r0, r1, dur, color, t, rise } of state.pulses)
      this.pulse(x, y, z, r0, r1, dur, color, -t, rise);
    for (const { x, y, z, r, speed, max, dust } of state.waves) {
      this.wave(x, y, z, speed, max);
      const w = this.waves.at(-1)!;
      w.r = r;
      w.dust = dust;
    }
    for (const { zid, x, y, z, yaw, pulling, dur, t, acc } of state.cones) {
      this.cone(zid, x, y, z, yaw, pulling, dur);
      // The telegraph adds an anticipation delay when first announced.
      Object.assign(this.cones.at(-1)!, { t, acc, dur });
    }
    for (const { id, x, y, z, yaw, dur, t } of state.gusts) {
      this.gust(id, x, y, z, yaw, dur);
      this.gusts.at(-1)!.t = t;
    }
    for (const { zid, x, y, z, dur, t } of state.beams) {
      this.tuck(zid, x, y, z, dur);
      this.beams.at(-1)!.t = t;
    }
    for (const { rock, x0, y0, z0, x1, y1, z1, dur, t, h } of state.flights) {
      this.fly(rock, x0, y0, z0, x1, y1, z1, dur, h);
      this.flights.at(-1)!.t = t;
    }
    for (const { pid, secs, t } of state.cloths) {
      this.sheet(pid, secs, 0, true);
      const c = this.cloths.get(pid);
      if (c) c.t = t;
    }
  }
}
