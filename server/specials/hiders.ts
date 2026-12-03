// Which of the map's Hide spots (shared/level.ts Hide) hold an Under-Bed this attempt (docs/ch5-contract.md; tuning:
// shared/specials.ts UNDERBED). Rolled afresh at the start of every attempt and never told to clients: the slippers
// under a prop are the only sign.
//
// Pacing: a spot is filled with a chance that grows with the team (fill) and the difficulty (fillDiff), never two within
// UNDERBED.gap m, at most UNDERBED.most in all. The map's first spot (Hide id 0) is its teaching spot and always filled.
// Every filled spot gets its Under-Bed at once, while the room is rebuilding the world for the attempt, so one never
// appears in a survivor's view (hide spots on the viaduct are in sight from far down the road); spots within
// UNDERBED.clear m of where a survivor starts are left empty. How many grab at once and how soon after one another is
// the Under-Bed's own rule (UNDERBED.holds, again: server/specials/underbed.ts). Under-Beds come only from hide spots,
// from their first chapter on (INTRO.from), on every difficulty; the director never rolls one.
import { INTRO, ZT, type DifficultyId } from '../../shared/constants';
import type { Level } from '../../shared/level';
import { UNDERBED } from '../../shared/specials';
import type { Player, Zombie } from '../types';
import { hideAt } from './underbed';

/** What the hiders need from the room (Room implements it). */
export interface HiderHost {
  readonly L: Level;
  readonly players: Map<number, Player>;
  standing(): Player[];
  /** Campaign position (chapter index + fraction of its route walked), for INTRO. */
  readonly campaignPos: number;
  /** Map index of the chapter in play (INTRO.from: the Under-Bed's first chapter). */
  readonly chapter: number;
  readonly difficulty: DifficultyId;
  /** A zombie of `type` at (x, y, z), through its module's `spawn` (BossHost.spawn). */
  spawn(type: number, x: number, y: number, zz: number): Zombie;
}

/** Chance each hide spot is filled for `n` survivors on `diff` (UNDERBED.fill x fillDiff, at most fillMax). */
export const fillChance = (n: number, diff: DifficultyId): number =>
  Math.min(
    UNDERBED.fillMax,
    UNDERBED.fill[Math.min(Math.max(n, 1), UNDERBED.fill.length) - 1] * UNDERBED.fillDiff[diff],
  );

export class Hiders {
  /** Per Hide: the id of the Under-Bed put under it this attempt, 0 = none. */
  private zid: number[] = [];

  constructor(private readonly h: HiderHost) {}
  private get list() {
    return this.h.L.def.hides ?? [];
  }

  /**
   * A fresh attempt (Room.reset, the dev jump; the survivors already stand where it starts). `fill`: roll and fill
   * the spots now (false in the Testing Room, whose spots are filled by hand). Returns the hide ids filled.
   */
  reset(fill = true): number[] {
    const list = this.list;
    this.zid = list.map(() => 0);
    if (!fill || !list.length || this.h.chapter < (INTRO.from[ZT.UNDERBED] ?? 0)) return [];
    const n = this.h.players.size,
      chance = fillChance(n, this.h.difficulty);
    const most = UNDERBED.most[Math.min(Math.max(n, 1), UNDERBED.most.length) - 1];
    const stand = this.h.standing();
    // The teaching spot first, then the rest in a random order.
    const order = list.map((_, i) => i).slice(1);
    for (let i = order.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [order[i], order[j]] = [order[j], order[i]];
    }
    const picked: number[] = [];
    for (const i of [0, ...order]) {
      if (picked.length >= most) break;
      const hd = list[i];
      if (i !== 0 && Math.random() >= chance) continue;
      if (stand.some((p) => Math.hypot(p.x - hd.x, p.z - hd.z, p.gy - hd.y) < UNDERBED.clear))
        continue;
      if (
        picked.some(
          (k) => Math.hypot(list[k].x - hd.x, list[k].z - hd.z, list[k].y - hd.y) < UNDERBED.gap,
        )
      )
        continue;
      picked.push(i);
    }
    for (const i of picked) this.place(i);
    return picked.sort((a, b) => a - b);
  }
  /** Put an Under-Bed under spot `id` now, whatever the roll said (the Testing Room's 'trigger hide'). Null if there is no such spot. */
  place(id: number): Zombie | null {
    const hd = this.list[id];
    if (!hd) return null;
    const z = this.h.spawn(ZT.UNDERBED, hd.x, hd.y, hd.z);
    hideAt(z, hd);
    this.zid[id] = z.id;
    return z;
  }
  /** Hide ids filled this attempt (whether or not their Under-Bed is still there). */
  filled(): number[] {
    const out: number[] = [];
    this.zid.forEach((z, i) => {
      if (z) out.push(i);
    });
    return out;
  }
  /** Per tick (not in the Testing Room). Nothing to do: every spot is filled when the attempt starts. Kept for the contract's hook site. */
  update(_dt: number): void {}
}
