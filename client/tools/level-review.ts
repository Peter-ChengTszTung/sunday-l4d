// Click-to-Pin Human Review Mode for `/tools/level.html`.
// Lets a human fly through any chapter/prefab, click a spot in 3D, leave a concise review note,
// and copy a structured JSON brief (exact tile, storey, prop/door, camera pose, comment) straight for an agent.
import type { PickInfo } from './level-pick';
import type { Pose } from './level-cam';

export type PinTag = 'layout' | 'polish' | 'lighting' | 'bug';

export interface ReviewPin {
  id: number;
  tag: PinTag;
  tile: [number, number];
  storey: number;
  prop?: PickInfo['prop'];
  door?: PickInfo['door'];
  camera: { x: number; y: number; z: number; yaw: number; pitch: number };
  comment: string;
}

const DEG = Math.PI / 180;
const STORE_PREFIX = 'sunday-l4d:review-pins:';

export class ReviewPins {
  private chapterId = '';
  private pins: ReviewPin[] = [];
  private nextId = 1;

  constructor(private readonly onChange: (mutated: boolean) => void) {}

  setChapter(id: string): void {
    this.chapterId = id;
    try {
      const raw = localStorage.getItem(STORE_PREFIX + id);
      this.pins = raw ? (JSON.parse(raw) as ReviewPin[]) : [];
      this.nextId = this.pins.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    } catch {
      this.pins = [];
      this.nextId = 1;
    }
    this.onChange(false);
  }

  list(): readonly ReviewPin[] {
    return this.pins;
  }

  add(pick: PickInfo, pose: Pose, tag: PinTag, comment: string): ReviewPin {
    const pin: ReviewPin = {
      id: this.nextId++,
      tag,
      tile: [pick.tile.x, pick.tile.z],
      storey: pick.storey,
      ...(pick.prop ? { prop: pick.prop } : {}),
      ...(pick.door ? { door: pick.door } : {}),
      camera: {
        x: +pose.x.toFixed(2),
        y: +pose.y.toFixed(2),
        z: +pose.z.toFixed(2),
        yaw: Math.round(pose.yaw / DEG),
        pitch: Math.round(pose.pitch / DEG),
      },
      comment: comment.trim(),
    };
    this.pins.push(pin);
    this.save();
    this.onChange(true);
    return pin;
  }

  remove(id: number): void {
    this.pins = this.pins.filter((p) => p.id !== id);
    this.save();
    this.onChange(true);
  }

  clear(): void {
    this.pins = [];
    this.save();
    this.onChange(true);
  }

  exportBrief(step: number): string {
    return JSON.stringify(
      {
        chapter: this.chapterId,
        step,
        pins: this.pins,
      },
      null,
      2,
    );
  }

  private save(): void {
    try {
      localStorage.setItem(STORE_PREFIX + this.chapterId, JSON.stringify(this.pins));
    } catch {
      /* ignore quota errors */
    }
  }
}
