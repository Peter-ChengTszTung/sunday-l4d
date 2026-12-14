// Positions, dimensions and mounted signs for cross-tile architecture. The
// brush can submit a Classic ink batch or record a physical fabrication plan.
import type * as pc from 'playcanvas';
import { TILE, STOREY, CEIL_H } from '../../shared/constants';
import { F, RAMP_DX, RAMP_DZ, normalizePoly, type Deco } from '../../shared/level';
import { polyRoofTopY } from './structure';
import { liftColor as lift, toneColor as tone } from './blueprints';
import { box, sphere, trs, make, type Geo } from './geo';
import type { Ctx, GeometryBatch, Storeys } from './worldkit';
import type { LookKit } from './look-kit';
import type { GlowSpot } from './atmo';

const T = TILE,
  cube = box(),
  ball = sphere(10, 7);
export type Brush = Pick<GeometryBatch, 'add'>;
export type StructureKind = 'portal' | 'crown' | 'cable' | 'stone' | 'brick';
export type StructuralBatch = (x: number, z: number, kind: StructureKind) => Brush;
export function isInsulator(g: Geo) {
  return g === ball;
}

export const strut = (
  b: Brush,
  color: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  t = 0.1,
  outline: 'box' | 'none' = 'none',
): void => {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    run = Math.hypot(dx, dz),
    len = Math.hypot(run, dy);
  if (len < 1e-3) return;
  // Along local x: tipped up about z, then turned about y (geo.ts `trs` applies Rx Ry Rz).
  b.add(
    cube,
    color,
    trs(
      (ax + bx) / 2,
      (ay + by) / 2,
      (az + bz) / 2,
      0,
      run < 1e-4 ? 0 : Math.atan2(-dz, dx),
      Math.atan2(dy, run),
      len,
      t,
      t,
    ),
    outline,
    0.02,
  );
};

export function infrastructure(
  ctx: Pick<Ctx, 'def' | 'S' | 'floorOf' | 'W' | 'H' | 'night'>,
  closedS: Storeys,
  batch: StructuralBatch,
  kit: LookKit,
  glows: Geo[],
  glowSpots: GlowSpot[],
) {
  const { def, S, floorOf, W, H } = ctx,
    WH = W * H;
  const { sign } = kit;
  function bridgeWork() {
    const batchFor = (x: number, z: number) => batch(x, z, 'portal');
    // Automatic overhead lateral portal & sway-bracing frames linking paired parallel bridge trusses (e.g. Freight Bridge)
    {
      // An unspecified truss is a one-metre roof or trestle member.
      // Only full-height side frames can carry an overhead bridge portal.
      const trsList = def.decos.filter(
        (d): d is Deco & { h: number; x1: number; z1: number } =>
          d.kind === 'truss' &&
          d.h !== undefined &&
          d.h >= 2.1 &&
          d.x1 !== undefined &&
          d.z1 !== undefined,
      );
      for (let i = 0; i < trsList.length; i++) {
        const a = trsList[i];
        const adx = a.x1 - a.x,
          adz = a.z1 - a.z,
          aLen = Math.hypot(adx, adz);
        if (aLen < 4) continue;
        const aux = adx / aLen,
          auz = adz / aLen,
          ah = a.h;
        for (let j = i + 1; j < trsList.length; j++) {
          const b2 = trsList[j];
          if (Math.abs(a.y + ah - b2.y - b2.h) > 0.03) continue;
          const bdx = b2.x1 - b2.x,
            bdz = b2.z1 - b2.z,
            bLen = Math.hypot(bdx, bdz);
          if (bLen < 4) continue;
          const bux = bdx / bLen,
            buz = bdz / bLen;
          if (Math.abs(aux * bux + auz * buz) < 0.98) continue; // not parallel
          // Perpendicular distance between truss lines
          const px = -auz,
            pz = aux;
          const sep = Math.abs((b2.x - a.x) * px + (b2.z - a.z) * pz);
          if (sep < 3.2 || sep > 15.5) continue;
          // Project b2 endpoints onto a's axis to find overlap span
          const tB0 = (b2.x - a.x) * aux + (b2.z - a.z) * auz;
          const tB1 = (b2.x1 - a.x) * aux + (b2.z1 - a.z) * auz;
          const s0 = Math.max(0, Math.min(tB0, tB1));
          const s1 = Math.min(aLen, Math.max(tB0, tB1));
          if (s1 - s0 < 3.5) continue;
          const signP = (b2.x - a.x) * px + (b2.z - a.z) * pz >= 0 ? 1 : -1;
          const col = a.color ?? 0x454a64;
          const sideY = a.y + ah;
          // Raise overhead cross-bracing portals +0.82 m with arched hip struts so Freight Bridge frames Depot Tower cleanly
          const portalY = sideY + 0.82;
          const hipIn = Math.min(0.95, sep * 0.18);
          const portals = Math.max(2, Math.round((s1 - s0) / 6));
          for (let pi = 0; pi <= portals; pi++) {
            const s = s0 + ((s1 - s0) * pi) / portals;
            const xA = a.x + aux * s,
              zA = a.z + auz * s;
            const xB = xA + px * signP * sep,
              zB = zA + pz * signP * sep;
            const hxA = xA + px * signP * hipIn,
              hzA = zA + pz * signP * hipIn;
            const hxB = xB - px * signP * hipIn,
              hzB = zB - pz * signP * hipIn;
            const bb = batchFor((xA + xB) / 2, (zA + zB) / 2);
            // Angled hip risers up from side truss chords + raised overhead portal tie-beam
            strut(bb, col, xA, sideY, zA, hxA, portalY, hzA, 0.15, 'box');
            strut(bb, col, xB, sideY, zB, hxB, portalY, hzB, 0.15, 'box');
            strut(bb, col, hxA, portalY, hzA, hxB, portalY, hzB, 0.15, 'box');
            // Overhead diagonal X wind-bracing between raised portal beams
            if (pi < portals) {
              const sNext = s0 + ((s1 - s0) * (pi + 1)) / portals;
              const nxA = a.x + aux * sNext + px * signP * hipIn,
                nzA = a.z + auz * sNext + pz * signP * hipIn;
              const nxB = a.x + aux * sNext + px * signP * (sep - hipIn),
                nzB = a.z + auz * sNext + pz * signP * (sep - hipIn);
              strut(bb, tone(col, 0.9), hxA, portalY, hzA, nxB, portalY, nzB, 0.075);
              strut(bb, tone(col, 0.9), hxB, portalY, hzB, nxA, portalY, nzA, 0.075);
            }
          }
        }
      }
    }
  }
  function rooftopSigns() {
    const batchFor = (x: number, z: number) => batch(x, z, 'crown');
    // Illuminated rooftop neon crowns & steel-truss signs on PolyBuildings (`pb.rooftopSign`).
    const hexLuma = (hex: number): number =>
      (0.299 * ((hex >> 16) & 255) + 0.587 * ((hex >> 8) & 255) + 0.114 * (hex & 255)) / 255;
    for (const pb of def.polyBuildings ?? []) {
      const rs = pb.rooftopSign;
      if (!rs) continue;
      const norm = normalizePoly(pb.points);
      if (norm.length < 3) continue;
      const ptsM: [number, number][] = norm.map(([px, pz]) => [px * T, pz * T]);
      let cx = 0,
        cz = 0,
        minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const [px, pz] of ptsM) {
        cx += px;
        cz += pz;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      cx /= ptsM.length;
      cz /= ptsM.length;
      const wM = maxX - minX,
        dM = maxZ - minZ;
      const minSide = Math.min(wM, dM);
      const aspect = Math.max(wM, dM) / Math.max(0.1, minSide);
      const hasSetback = pb.roofKind === 'art_deco' || pb.roofKind === 'stepped';
      const inset = pb.roofKind === 'art_deco' ? 0.55 : 0.7;

      type SignDir = 'n' | 's' | 'e' | 'w' | number | undefined;
      type MountSpec = { edgeIdx: number; sx: number; sz: number; yaw: number; len: number };
      const findMount = (dir: SignDir): MountSpec | null => {
        let wantNx = 0,
          wantNz = 0,
          hasDir = false;
        if (typeof dir === 'number') {
          wantNx = Math.sin(dir);
          wantNz = Math.cos(dir);
          hasDir = true;
        } else if (dir === 'n') {
          wantNz = -1;
          hasDir = true;
        } else if (dir === 's') {
          wantNz = 1;
          hasDir = true;
        } else if (dir === 'e') {
          wantNx = 1;
          hasDir = true;
        } else if (dir === 'w') {
          wantNx = -1;
          hasDir = true;
        }
        let bestScore = -Infinity;
        let best: MountSpec | null = null;
        for (let i = 0; i < ptsM.length; i++) {
          const [ax, az] = ptsM[i];
          const [bx, bz] = ptsM[(i + 1) % ptsM.length];
          const dx = bx - ax,
            dz = bz - az;
          const len = Math.hypot(dx, dz);
          if (len < 2.2) continue;
          const nx = dz / len,
            nz = -dx / len;
          const dot = hasDir ? nx * wantNx + nz * wantNz : 1;
          if (hasDir && dot < 0.55) continue;
          const score = hasDir ? dot * 20 + len : len;
          if (score > bestScore) {
            bestScore = score;
            best = {
              edgeIdx: i,
              sx: (ax + bx) * 0.5 - nx * inset,
              sz: (az + bz) * 0.5 - nz * inset,
              yaw: Math.atan2(nx, nz),
              len,
            };
          }
        }
        return best;
      };

      const wantDirs: SignDir[] = [];
      if (rs.faces && rs.faces.length) {
        for (const f of rs.faces) wantDirs.push(f);
      } else if (rs.doubleSided) {
        const isTower = aspect <= 1.65 && minSide >= 8.0;
        if (isTower) {
          wantDirs.push('n', 's', 'e', 'w');
        } else {
          let prim: 'n' | 's' | 'e' | 'w' = 's';
          if (rs.face === 'n' || rs.face === 's' || rs.face === 'e' || rs.face === 'w') {
            prim = rs.face;
          } else {
            const m0 = findMount(rs.face);
            if (m0) {
              const nx = Math.sin(m0.yaw),
                nz = Math.cos(m0.yaw);
              prim = Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 'e' : 'w') : nz > 0 ? 's' : 'n';
            }
          }
          const opp: Record<'n' | 's' | 'e' | 'w', 'n' | 's' | 'e' | 'w'> = {
            n: 's',
            s: 'n',
            e: 'w',
            w: 'e',
          };
          wantDirs.push(prim, opp[prim]);
        }
      } else {
        wantDirs.push(rs.face);
      }

      const mounts: MountSpec[] = [];
      const usedEdges = new Set<number>();
      for (const dir of wantDirs) {
        const m = findMount(dir);
        if (m && !usedEdges.has(m.edgeIdx)) {
          usedEdges.add(m.edgeIdx);
          mounts.push(m);
        }
      }
      if (!mounts.length) {
        mounts.push({
          edgeIdx: -1,
          sx: cx,
          sz: cz,
          yaw: typeof rs.face === 'number' ? rs.face : 0,
          len: 8,
        });
      }

      const baseY =
        (pb.roofKind === 'art_deco' ? (pb.lv ?? 0) * STOREY + pb.height : polyRoofTopY(pb)) + 0.02;
      const sh = rs.height ?? (rs.text ? 2.1 : 1.5);
      const legH = 1.05;
      const rawCol = rs.color ?? 0x5ff0e0;
      const rawAcc = rs.accent;
      // Guarantee razor-sharp neon contrast: if `accent` is a bright neon color (luma > 0.24),
      // keep deep midnight-navy backing behind glowing lettering and use `accent` for the outer neon frame!
      const brightAccent = rawAcc !== undefined && hexLuma(rawAcc) > 0.24;
      const bg = rawAcc !== undefined && !brightAccent ? rawAcc : 0x16122c;
      const fg = hexLuma(rawCol) < 0.35 ? 0xfff4d8 : rawCol;
      const rimCol = brightAccent ? rawAcc! : fg;
      const STEEL = 0x3b3852;
      const multiMount = mounts.length > 1;
      const spanFrac = mounts.length > 2 ? 0.66 : 0.76;
      const braceBack = hasSetback
        ? Math.min(1.15, Math.max(0.42, (pb.stepInset ?? 0.7) * T - inset - 0.18))
        : 1.25;

      for (const mSpec of mounts) {
        const { sx, sz, yaw } = mSpec;
        const span = Math.min(14, Math.max(3.6, mSpec.len * spanFrac));
        const rb = batchFor(sx, sz);
        const rf = (m: pc.Mat4) => trs(sx, baseY, sz, 0, yaw, 0).mul(m);
        const rpt = (lx: number, ly: number, lz: number): [number, number, number] => {
          const v = rf(trs(lx, ly, lz)).getTranslation();
          return [v.x, v.y, v.z];
        };
        const postCount = span > 8 ? 3 : 2;
        const halfW = span * 0.5;
        for (let i = 0; i < postCount; i++) {
          const px = -halfW + 0.45 + ((span - 0.9) * i) / (postCount - 1);
          rb.add(
            cube,
            STEEL,
            rf(trs(px, (legH + sh) * 0.5, -0.18, 0, 0, 0, 0.16, legH + sh, 0.16)),
            'box',
            0.015,
          );
          rb.add(cube, 0x2b2540, rf(trs(px, 0.05, -0.18, 0, 0, 0, 0.42, 0.1, 0.42)), 'none');
          // Rear raking A-frame brace grounded cleanly on the roof/terrace deck
          strut(rb, STEEL, ...rpt(px, legH + sh * 0.72, -0.22), ...rpt(px, 0.05, -braceBack), 0.1);
        }
        // Cross-bracing lattice struts between truss posts
        for (let i = 0; i < postCount - 1; i++) {
          const x0 = -halfW + 0.45 + ((span - 0.9) * i) / (postCount - 1);
          const x1 = -halfW + 0.45 + ((span - 0.9) * (i + 1)) / (postCount - 1);
          strut(rb, STEEL, ...rpt(x0, 0.2, -0.18), ...rpt(x1, legH + 0.1, -0.18), 0.07);
          strut(rb, STEEL, ...rpt(x1, 0.2, -0.18), ...rpt(x0, legH + 0.1, -0.18), 0.07);
        }
        if (rs.text) {
          // Opaque slate-steel cabinet housing + high-contrast illuminated sign face(s) + front-anchored neon rim.
          // Keep neon border bars strictly on lit side(s) so single-sided signs never look like hollow cyan frames from behind!
          const drawBack = !hasSetback || !multiMount;
          rb.add(
            cube,
            0x2c2842,
            rf(trs(0, legH + sh * 0.5, 0, 0, 0, 0, span + 0.24, sh + 0.24, 0.22)),
            'box',
            0.025,
          );
          sign(rs.text, rf(trs(0, legH + sh * 0.5, 0.125)), span, sh, fg, bg, true);
          if (drawBack) {
            sign(
              rs.text,
              rf(trs(0, legH + sh * 0.5, -0.125, 0, Math.PI, 0)),
              span,
              sh,
              fg,
              bg,
              true,
            );
          } else {
            // Ribbed industrial steel back bracing on single-sided rooftop sign cabinets
            for (const fy of [0.24, 0.76])
              rb.add(
                cube,
                STEEL,
                rf(trs(0, legH + sh * fy, -0.13, 0, 0, 0, span + 0.1, 0.1, 0.06)),
                'none',
              );
          }
          // Neon border tubes placed strictly on the lit face(s), never protruding out an unlit back!
          const neonZs = drawBack ? [0.1, -0.1] : [0.1];
          for (const nz of neonZs) {
            for (const sy of [legH - 0.13, legH + sh + 0.13])
              glows.push(make(cube, rimCol, rf(trs(0, sy, nz, 0, 0, 0, span + 0.3, 0.09, 0.08))));
            for (const sx2 of [-halfW - 0.14, halfW + 0.14])
              glows.push(
                make(
                  cube,
                  rimCol,
                  rf(trs(sx2, legH + sh * 0.5, nz, 0, 0, 0, 0.09, sh + 0.16, 0.07)),
                ),
              );
          }
          const haloSides = multiMount ? [1] : [-1, 1];
          for (const sd of haloSides) {
            const [gx, gy, gz] = rpt(0, legH + sh * 0.5, sd * 0.85);
            glowSpots.push({
              x: gx,
              y: gy,
              z: gz,
              size: Math.min(6.0, Math.max(2.6, span * 0.55)),
              color: fg,
              k: 0.62 * (0.35 + 0.65 * ctx.night),
            });
          }
        } else {
          // Illuminated Art-Deco neon crown frame (opaque dark steel fascia backing + front-mounted horizontal neon bars + finials)
          rb.add(
            cube,
            0x2c2842,
            rf(trs(0, legH + sh * 0.5, -0.02, 0, 0, 0, span + 0.14, sh * 0.88, 0.18)),
            'box',
            0.02,
          );
          const barYs = [legH + 0.16, legH + sh * 0.52, legH + sh - 0.12];
          for (let bi = 0; bi < barYs.length; bi++) {
            const bc = bi === 1 ? rimCol : fg;
            glows.push(
              make(cube, bc, rf(trs(0, barYs[bi], 0.1, 0, 0, 0, span + 0.18, 0.11, 0.07))),
            );
          }
          for (const sx2 of [-halfW, 0, halfW])
            glows.push(
              make(
                cube,
                0xffe2a0,
                rf(trs(sx2, legH + sh + 0.18, 0.1, 0, 0, Math.PI / 4, 0.26, 0.26, 0.08)),
              ),
            );
          const [gx, gy, gz] = rpt(0, legH + sh * 0.5, 0.6);
          glowSpots.push({
            x: gx,
            y: gy,
            z: gz,
            size: Math.min(4.8, Math.max(2.2, span * 0.45)),
            color: fg,
            k: 0.55 * (0.35 + 0.65 * ctx.night),
          });
        }
      }
    }
  }
  function clearance() {
    // Crisp double-sided black-on-yellow `MAX 2.1M` clearance text on procedural `garage_ramp` overhead bars (`storeys.ts`).
    for (const r of def.ramps) {
      if (r.ladder || r.style !== 'garage_ramp') continue;
      const dx = RAMP_DX[r.dir],
        dz = RAMP_DZ[r.dir],
        alongX = dx !== 0,
        sgn = alongX ? dx : dz,
        yb = r.lv * STOREY;
      const low = (sgn > 0 ? (alongX ? r.x0 : r.z0) : (alongX ? r.x1 : r.z1) + 1) * T;
      const w0 = (alongX ? r.z0 : r.x0) * T,
        w1 = ((alongX ? r.z1 : r.x1) + 1) * T;
      const width = w1 - w0,
        wm = (w0 + w1) * 0.5;
      const gA = low + sgn * 0.4;
      const sw = Math.min(width - 0.6, 2.2),
        sh = 0.16;
      if (alongX) {
        sign(
          'MAX 2.1M',
          trs(gA + 0.075, yb + 2.55, wm, 0, Math.PI / 2, 0),
          sw,
          sh,
          0x1a1726,
          0xf2c14e,
        );
        sign(
          'MAX 2.1M',
          trs(gA - 0.075, yb + 2.55, wm, 0, -Math.PI / 2, 0),
          sw,
          sh,
          0x1a1726,
          0xf2c14e,
        );
      } else {
        sign('MAX 2.1M', trs(wm, yb + 2.55, gA + 0.075, 0, 0, 0), sw, sh, 0x1a1726, 0xf2c14e);
        sign('MAX 2.1M', trs(wm, yb + 2.55, gA - 0.075, 0, Math.PI, 0), sw, sh, 0x1a1726, 0xf2c14e);
      }
    }
  }
  function draw(d: Deco) {
    const batchFor = (x: number, z: number) => batch(x, z, 'cable');
    const text = d.text ?? '';
    const f = (m: pc.Mat4) => trs(d.x, d.y, d.z, 0, d.rot ?? 0, 0).mul(m);
    const glow = (g: Geo, c: number, m: pc.Mat4) => glows.push(make(g, c, f(m)));
    const halo = (x: number, y: number, z: number, size: number, c: number, k: number) => {
      const p = f(trs(x, y, z)).getTranslation();
      kit.halo?.(p.x, p.y, p.z, size, c, k);
    };
    switch (d.kind) {
      case 'rail': {
        // On Ch1 streetcar avenues (ground-level rails embedded in F.ASPHALT), suspend continuous dark steel
        // overhead trolley catenary wire (y = 4.74 m) + upper messenger wire + vertical droppers meeting the tram pantograph!
        if (def.id !== 'ch1' || d.y >= 1) break;
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z);
        if (len < 6) break;
        const midX = (d.x + x1) * 0.5,
          midZ = (d.z + z1) * 0.5;
        if (floorOf(Math.floor(midX / T), Math.floor(midZ / T), 0) !== F.ASPHALT) break;
        const wireY = 4.74,
          messY = 5.26;
        const segs = Math.max(4, Math.round(len / 4));
        const dx = (x1 - d.x) / len,
          dz = (z1 - d.z) / len;
        const tx = -dz,
          tz = dx;
        for (let i = 0; i < segs; i++) {
          const f0 = i / segs,
            f1 = (i + 1) / segs;
          const ax = d.x + (x1 - d.x) * f0,
            az = d.z + (z1 - d.z) * f0;
          const bx = d.x + (x1 - d.x) * f1,
            bz = d.z + (z1 - d.z) * f1;
          const mX = (ax + bx) * 0.5,
            mZ = (az + bz) * 0.5;
          // Skip catenary wire under bridge/underpass slabs so it never clips concrete undersides!
          const mTx = Math.floor(mX / T),
            mTz = Math.floor(mZ / T);
          if (
            S.levels > 1 &&
            mTx >= 0 &&
            mTz >= 0 &&
            mTx < W &&
            mTz < H &&
            (def.floor[WH + mTz * W + mTx] !== F.NONE || closedS.wall[WH + mTz * W + mTx] === 1)
          )
            continue;
          const bb = batchFor(mX, mZ);
          strut(bb, 0x1d1b2b, ax, wireY, az, bx, wireY, bz, 0.032);
          strut(bb, 0x262438, ax, messY, az, bx, messY, bz, 0.024);
          // Vertical catenary dropper hanger every segment
          strut(bb, 0x35324a, ax, wireY, az, ax, messY, az, 0.02);
          // Transverse steel cross-span support cable every 12 m anchored cleanly across street sides
          if (i > 0 && i % 3 === 0) {
            strut(
              bb,
              0x232134,
              ax - tx * 4.8,
              messY + 0.14,
              az - tz * 4.8,
              ax + tx * 4.8,
              messY + 0.14,
              az + tz * 4.8,
              0.026,
            );
          }
        }
        break;
      }
      case 'wire': {
        // Overhead catenary trolley / utility power wire from (x, z) to (x1, z1) at height d.y + (d.h ?? 5.4).
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z);
        if (len < 0.2) break;
        const n = Math.max(4, Math.min(12, Math.round(len / 2.5)));
        const top = d.y + (d.h ?? 5.4);
        const sag = Math.min(0.42, len * 0.025);
        const col = d.color ?? 0x1e1b2c;
        const ptW = (k: number): [number, number, number] => [
          d.x + (x1 - d.x) * k,
          top - sag * Math.sin(Math.PI * k),
          d.z + (z1 - d.z) * k,
        ];
        for (let i = 0; i < n; i++) {
          const a = ptW(i / n),
            c2 = ptW((i + 1) / n);
          strut(
            batchFor((a[0] + c2[0]) / 2, (a[2] + c2[2]) / 2),
            col,
            a[0],
            a[1],
            a[2],
            c2[0],
            c2[1],
            c2[2],
            0.028,
          );
        }
        // Ceramic insulator beads near both ends
        for (const k of [0.06, 0.94]) {
          const [ix, iy, iz] = ptW(k);
          batchFor(ix, iz).add(ball, 0x8ea4b8, trs(ix, iy, iz, 0, 0, 0, 0.055), 'none');
        }
        break;
      }
      case 'arch': {
        const b = batch(d.x, d.z, d.style === 'brick' ? 'brick' : 'stone');
        // Arched masonry railway viaduct / tunnel portal framing an opening:
        // dressed stone piers, impost capitals, curved voussoir arch ring, proud keystone, closed spandrels,
        // top coping cornice, optional vaulted interior ribs when `d > 2.2`, optional plaque & warm sconce lamps.
        const aw = Math.max(2.6, d.w ?? 6),
          ah = Math.max(3.2, d.h ?? CEIL_H),
          ad = Math.max(0.6, d.d ?? 1.2);
        const isBrick = d.style === 'brick';
        const c = d.color ?? (isBrick ? 0x8e4c44 : 0x7c748a);
        const trim = d.color2 ?? lift(c, 0.22);
        const dark = tone(c, 0.68);
        const pierW = Math.min(0.64, aw * 0.13);
        const innerR = Math.max(0.8, aw * 0.5 - pierW);
        const springY = Math.min(ah - 1.1, Math.max(2.25, ah * 0.54));
        const riseY = Math.max(0.65, ah - 0.5 - springY);
        const ringT = Math.min(0.42, riseY * 0.34);

        // 1. Left & right masonry pier jambs + stepped plinths + projecting impost capitals
        for (const sx of [-1, 1]) {
          const px = sx * (aw * 0.5 - pierW * 0.5);
          b.add(cube, dark, f(trs(px, 0.2, 0, 0, 0, 0, pierW + 0.14, 0.4, ad + 0.14)), 'box', 0.02);
          b.add(
            cube,
            c,
            f(
              trs(
                px,
                0.4 + (springY - 0.4) * 0.5,
                0,
                0,
                0,
                0,
                pierW,
                Math.max(0.2, springY - 0.4),
                ad,
              ),
            ),
            'box',
            0.025,
          );
          b.add(
            cube,
            trim,
            f(trs(px, springY + 0.09, 0, 0, 0, 0, pierW + 0.18, 0.18, ad + 0.2)),
            'box',
            0.02,
          );
          // Warm wrought-iron tunnel sconce lantern on impost capital
          if (d.style !== 'unlit') {
            const lx = sx * (aw * 0.5 - pierW * 0.5);
            const lz = ad * 0.5 + 0.18;
            b.add(
              cube,
              0x2b2540,
              f(trs(lx, springY + 0.06, lz - 0.06, 0, 0, 0, 0.08, 0.08, 0.2)),
              'none',
            );
            b.add(
              cube,
              0x2b2540,
              f(trs(lx, springY + 0.24, lz, 0, 0, 0, 0.24, 0.06, 0.24)),
              'none',
            );
            glow(cube, 0xffe49e, trs(lx, springY + 0.1, lz, 0, 0, 0, 0.16, 0.2, 0.16));
            halo(lx, springY + 0.1, lz + 0.22, 1.8, 0xffd078, 0.5);
          }
        }

        // 2. Curved stone voussoir arch ring (10 radial wedge blocks + proud central keystone)
        const nVous = 10;
        for (let i = 0; i < nVous; i++) {
          const a0 = (Math.PI * i) / nVous;
          const a1 = (Math.PI * (i + 1)) / nVous;
          const am = (a0 + a1) * 0.5;
          const rx = -Math.cos(am) * (innerR + ringT * 0.5);
          const ry = springY + Math.sin(am) * (riseY + ringT * 0.5);
          const tx = Math.sin(am) * (innerR + ringT * 0.5);
          const ty = Math.cos(am) * (riseY + ringT * 0.5);
          const ang = Math.atan2(ty, tx);
          const segW = Math.hypot(
            (Math.cos(a0) - Math.cos(a1)) * (innerR + ringT * 0.5),
            (Math.sin(a1) - Math.sin(a0)) * (riseY + ringT * 0.5),
          );
          const vCol = i % 2 === 0 ? trim : tone(c, 0.92);
          b.add(
            cube,
            vCol,
            f(trs(rx, ry, 0, 0, 0, ang, segW + 0.06, ringT, ad + 0.12)),
            'box',
            0.018,
          );
        }
        // Prominent proud central keystone at the crown
        b.add(
          cube,
          lift(trim, 0.15),
          f(trs(0, springY + riseY + ringT * 0.56, 0, 0, 0, 0, 0.44, ringT + 0.2, ad + 0.22)),
          'box',
          0.022,
        );

        // 3. Closed masonry spandrels filling upper corners cleanly up to the viaduct cornice
        const spTop = ah - 0.16;
        const slices = 10;
        const sliceW = aw / slices;
        for (let i = 0; i < slices; i++) {
          const sx = -aw * 0.5 + (i + 0.5) * sliceW;
          const nx = Math.abs(sx) / (innerR + ringT * 0.65);
          const archY =
            nx < 1 ? springY + Math.sqrt(1 - nx * nx) * (riseY + ringT * 0.65) : springY + 0.18;
          const sh = spTop - archY;
          if (sh > 0.08) {
            b.add(cube, c, f(trs(sx, archY + sh * 0.5, 0, 0, 0, 0, sliceW + 0.02, sh, ad)), 'none');
          }
        }

        // 4. Projecting top viaduct stone coping cornice
        b.add(
          cube,
          trim,
          f(trs(0, ah - 0.03, 0, 0, 0, 0, aw + 0.52, 0.26, ad + 0.28)),
          'box',
          0.025,
        );
        b.add(cube, dark, f(trs(0, ah - 0.19, 0, 0, 0, 0, aw + 0.26, 0.08, ad + 0.16)), 'none');

        // 5. Optional recessed interior tunnel arch ribs when `d > 2.2 m`
        if (ad > 2.2) {
          const ribs = Math.max(1, Math.floor(ad / 3.0));
          for (let ri = 1; ri <= ribs; ri++) {
            const rz = -ad * 0.5 + (ad * ri) / (ribs + 1);
            for (let i = 0; i < 8; i++) {
              const am = (Math.PI * (i + 0.5)) / 8;
              const rx = -Math.cos(am) * (innerR + 0.14);
              const ry = springY + Math.sin(am) * (riseY + 0.14);
              const ang = Math.atan2(Math.cos(am) * riseY, Math.sin(am) * innerR);
              b.add(cube, dark, f(trs(rx, ry, rz, 0, 0, ang, innerR * 0.48, 0.26, 0.28)), 'none');
            }
          }
        }

        // 6. Optional tunnel nameplate plaque above keystone
        if (text) {
          const pw = Math.min(aw * 0.62, Math.max(2.4, text.length * 0.26));
          const ph = 0.54;
          const py = Math.min(ah - 0.2, springY + riseY + ringT * 0.58);
          b.add(
            cube,
            0x241f36,
            f(trs(0, py, ad * 0.5 + 0.15, 0, 0, 0, pw + 0.16, ph + 0.14, 0.08)),
            'box',
            0.015,
          );
          sign(text, f(trs(0, py, ad * 0.5 + 0.2)), pw, ph, 0xfff1c9, 0x241f36, false);
        }
        break;
      }
    }
  }
  return { draw, bridgeWork, rooftopSigns, clearance };
}
