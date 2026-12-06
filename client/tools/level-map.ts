// The level viewer's corner minimap: one storey of the chapter from above (x right, z down, as in the Maps tab,
// with its colours: map-colors.ts), with doors, stairs, pickups, quest steps, the spawn, the shot on show and the
// camera. Click it to teleport. The tiles are painted once per storey, one pixel a tile, and scaled up; the
// overlays are redrawn each frame.
import { F, type Level, type Step } from '../../shared/level';
import { STOREY, TILE } from '../../shared/constants';
import { FLOOR_COL, WALL_COL, PICK_COL, WEAPON_COL, KIND_COL } from './map-colors';
import type { Pose } from './level-cam';

/** Step kinds the Maps tab has no colour for yet (chapter 5's). */
const MORE_KIND: Record<string, string> = { escort: '#b9a4ff', carry: '#63e6be', split: '#f783ac' };
export const kindColor = (kind: string): string => KIND_COL[kind] ?? MORE_KIND[kind] ?? '#ffffff';
/** Longest side of the map on screen (CSS px). */
const MAX_PX = 280;

/** Storey a step's waypoint is on. */
export const stepStorey = (L: Level, s: Step): number =>
  s.area?.lv ?? Math.max(0, Math.min(L.levels - 1, Math.round((s.at.y ?? 0) / STOREY)));

export interface MapState {
  pose: Pose;
  doorMask: number;
  /** Selected quest step, -1 for none. */
  step: number;
  /** Last picked tile (node), -1 for none. */
  picked: number;
  /** Pickups drawn? */
  pickups: boolean;
}

export class Minimap {
  /** Storey on show. */
  lv = 0;
  /** Click on the map: metres and the storey on show. */
  onTeleport: ((x: number, z: number, lv: number) => void) | null = null;
  private L!: Level;
  private g: CanvasRenderingContext2D;
  private tiles: HTMLCanvasElement[] = [];
  /** CSS px per tile. */
  private s = 1;
  private dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.onTeleport?.(
        ((e.clientX - r.left) / this.s) * TILE,
        ((e.clientY - r.top) / this.s) * TILE,
        this.lv,
      );
    });
  }

  setLevel(L: Level): void {
    this.L = L;
    this.lv = Math.min(this.lv, L.levels - 1);
    this.s = MAX_PX / Math.max(L.W, L.H);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(L.W * this.s),
      h = Math.round(L.H * this.s);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.tiles = [];
    for (let k = 0; k < L.levels; k++) this.tiles.push(this.paintTiles(k));
  }

  /** One pixel per tile: floor colour, wall colour, transparent for upstairs air. */
  private paintTiles(lv: number): HTMLCanvasElement {
    const L = this.L,
      def = L.def,
      cv = document.createElement('canvas');
    cv.width = L.W;
    cv.height = L.H;
    const g = cv.getContext('2d')!;
    for (let z = 0; z < L.H; z++)
      for (let x = 0; x < L.W; x++) {
        const n = L.node(x, z, lv),
          f = def.floor[n];
        let col: string;
        if (f === F.NONE) {
          // Upstairs, an auto wall (wallH 0) is just the top of the column below: leave it see-through like air.
          if (def.air[n] || (lv > 0 && def.wallH[n] <= lv * STOREY)) continue;
          col = WALL_COL[def.wallKind[n]] ?? '#2a2140';
        } else col = FLOOR_COL[f] ?? '#888888';
        g.fillStyle = col;
        g.fillRect(x, z, 1, 1);
        if (def.ramp[n]) {
          // Stairs lighter, ladders orange, so the ways between storeys stand out.
          g.fillStyle = def.ladder[n] ? 'rgba(255,146,43,0.75)' : 'rgba(255,255,255,0.4)';
          g.fillRect(x, z, 1, 1);
        }
      }
    return cv;
  }

  draw(st: MapState): void {
    const L = this.L,
      def = L.def,
      g = this.g,
      s = this.s,
      lv = this.lv,
      T = s / TILE; // CSS px per metre
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#120c1c';
    g.fillRect(0, 0, L.W * s, L.H * s);
    // The storey below shows faintly through air, for bearings.
    if (lv > 0) {
      g.globalAlpha = 0.3;
      g.drawImage(this.tiles[lv - 1], 0, 0, L.W * s, L.H * s);
      g.globalAlpha = 1;
    }
    g.drawImage(this.tiles[lv], 0, 0, L.W * s, L.H * s);

    // Doors: pink shut, teal open.
    for (const d of def.doors) {
      if ((d.lv ?? 0) !== lv) continue;
      const open = (st.doorMask >>> d.id) & 1;
      g.fillStyle = open ? 'rgba(57,197,187,0.6)' : '#ff5d8f';
      const x0 = Math.min(d.x0, d.x1),
        z0 = Math.min(d.z0, d.z1);
      g.fillRect(
        x0 * s - 0.5,
        z0 * s - 0.5,
        (Math.abs(d.x1 - d.x0) + 1) * s + 1,
        (Math.abs(d.z1 - d.z0) + 1) * s + 1,
      );
    }
    // Pickups: dots (objective machines and quest items bigger).
    if (st.pickups)
      for (const p of def.pickups) {
        if (Math.round((p.y ?? 0) / STOREY) !== lv) continue;
        const big = p.kind === 'obj' || p.kind === 'item';
        g.fillStyle = PICK_COL[p.kind] ?? WEAPON_COL;
        g.fillRect(p.x * T - (big ? 2 : 1), p.z * T - (big ? 2 : 1), big ? 4 : 2, big ? 4 : 2);
      }
    // Selected step's area.
    const sel = def.steps[st.step];
    if (sel?.area && (sel.area.lv ?? 0) === lv) {
      const r = sel.area;
      g.fillStyle = 'rgba(255,212,59,0.25)';
      g.strokeStyle = '#ffd43b';
      g.lineWidth = 1.5;
      g.fillRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s);
      g.strokeRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s);
    }
    // Steps: numbered dots at their waypoints (faint on other storeys).
    g.font = 'bold 9px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    def.steps.forEach((step, i) => {
      const x = step.at.x * T,
        z = step.at.z * T,
        on = i === st.step;
      g.globalAlpha = stepStorey(L, step) === lv ? 1 : 0.3;
      g.beginPath();
      g.arc(x, z, on ? 7.5 : 6, 0, Math.PI * 2);
      g.fillStyle = kindColor(step.kind);
      g.fill();
      g.lineWidth = on ? 2 : 1;
      g.strokeStyle = on ? '#fff' : '#1a1226';
      g.stroke();
      g.fillStyle = '#1a1226';
      g.fillText(String(i), x, z + 0.5);
    });
    g.globalAlpha = 1;
    // Spawn: green ring.
    const sp = def.spawns[0];
    if (sp) {
      g.beginPath();
      g.arc(sp.x * T, sp.z * T, 4, 0, Math.PI * 2);
      g.strokeStyle = '#7ddc6a';
      g.lineWidth = 2;
      g.stroke();
    }
    // Last picked tile.
    if (st.picked >= 0 && L.lvOf(st.picked) === lv) {
      g.strokeStyle = '#fff';
      g.lineWidth = 1;
      g.strokeRect(L.nodeX(st.picked) * s - 1, L.nodeZ(st.picked) * s - 1, s + 2, s + 2);
    }
    // Camera: a view wedge and an arrowhead. Yaw 0 looks down -z (up the map), positive yaw turns towards -x.
    const cx = st.pose.x * T,
      cz = st.pose.z * T,
      a = -Math.PI / 2 - st.pose.yaw; // canvas angle of the facing
    g.beginPath();
    g.moveTo(cx, cz);
    g.arc(cx, cz, 26, a - 0.55, a + 0.55);
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fill();
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 7, cz + Math.sin(a) * 7);
    g.lineTo(cx + Math.cos(a + 2.5) * 5, cz + Math.sin(a + 2.5) * 5);
    g.lineTo(cx + Math.cos(a - 2.5) * 5, cz + Math.sin(a - 2.5) * 5);
    g.closePath();
    g.fillStyle = '#fff';
    g.strokeStyle = '#1a1226';
    g.lineWidth = 1;
    g.fill();
    g.stroke();
  }
}
