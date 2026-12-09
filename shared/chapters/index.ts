// Campaign registry. Chapters are built lazily and cached.
//
// One entry is one map. A long chapter may ship as two maps (chapter 5: ch5a and ch5b, docs/ch5-contract.md): both carry
// the same chapter number `no` and a `part`. Entries belong to a campaign (1: chapters 1-4, 2: chapter 5 on); winning a
// map moves on to the next entry of its campaign and the last one loops back to that campaign's first (nextChapter).
import { Level, type ChapterDef } from '../level';
import * as ch1 from './ch1';
import * as ch2 from './ch2';
import * as ch3 from './ch3';
import * as ch4 from './ch4';
import * as ch5a from './ch5a';
import * as ch5b from './ch5b';
import * as ch6a from './ch6a';
import * as ch6b from './ch6b';
import { isTestRoom, testRoomLevel } from '../testroom';

/**
 * A chapter file's META. `no`: the chapter number shown to players (default: its place in the list + 1); `part`: 1 or 2
 * when the chapter is two maps; `campaign`: which campaign it belongs to (default 1).
 */
export interface ChapterMeta {
  id: string;
  title: string;
  subtitle: string;
  no?: number;
  part?: number;
  campaign?: number;
}
interface ChapterModule {
  META: ChapterMeta;
  build(): ChapterDef;
}
const MODULES: ChapterModule[] = [ch1, ch2, ch3, ch4, ch5a, ch5b, ch6a, ch6b];

/** Every map in play order. `index` is the chapter id on the wire and in room lists; `no`, `part` (0 = a one-map chapter) and `campaign` are for display and for nextChapter. */
export const CHAPTERS = MODULES.map((m, i) => ({
  index: i,
  id: m.META.id,
  title: m.META.title,
  subtitle: m.META.subtitle,
  no: m.META.no ?? i + 1,
  part: m.META.part ?? 0,
  campaign: m.META.campaign ?? 1,
}));
const cache = new Map<number, Level>();

export function getLevel(i: number): Level {
  // The Testing Room (shared/testroom.ts) is a chapter id outside the campaign.
  if (isTestRoom(i)) return testRoomLevel();
  const n = ((i % MODULES.length) + MODULES.length) % MODULES.length;
  let l = cache.get(n);
  if (!l) {
    l = new Level(MODULES[n].build());
    cache.set(n, l);
  }
  return l;
}
export const chapterCount = (): number => MODULES.length;
/** The map that follows map `i` when it is won: the next of its campaign, or that campaign's first after its last. */
export function nextChapter(i: number): number {
  const c = CHAPTERS[i];
  if (!c) return 0;
  const next = CHAPTERS[i + 1];
  return next && next.campaign === c.campaign
    ? next.index
    : CHAPTERS.find((o) => o.campaign === c.campaign)!.index;
}
/** How a map is numbered for players: "5" for a one-map chapter, "5-1" / "5-2" for the two halves of chapter 5. */
export const chapterNo = (i: number): string => {
  const c = CHAPTERS[i];
  return c ? (c.part ? `${c.no}-${c.part}` : String(c.no)) : String(i + 1);
};
