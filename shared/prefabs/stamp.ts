// Coordinate-transforming multi-storey BuildingPrefab stamper for LevelBuilder.
import { STOREY } from '../constants';
import { BEVEL, F, WALL, type BevelKind, type LevelBuilder, type RampDir } from '../level';
import type {
  BevelCorner,
  BuildingPrefab,
  BuildingSkin,
  Rot90,
  StampOpts,
  StampResult,
} from './schema';

const DIRS_CW: RampDir[] = ['+x', '+z', '-x', '-z'];

function rotDir(dir: RampDir, rot: Rot90, mirrorX: boolean): RampDir {
  let d = dir;
  if (mirrorX) {
    if (d === '+x') d = '-x';
    else if (d === '-x') d = '+x';
  }
  const idx = DIRS_CW.indexOf(d);
  return DIRS_CW[(idx + rot / 90) % 4];
}

function rotBevel(corner: BevelCorner, rot: Rot90, mirrorX: boolean): BevelKind {
  let dx = corner.endsWith('e') ? 1 : -1;
  let dz = corner.startsWith('s') ? 1 : -1;
  if (mirrorX) dx = -dx;
  let rx = dx,
    rz = dz;
  if (rot === 90) {
    rx = -dz;
    rz = dx;
  } else if (rot === 180) {
    rx = -dx;
    rz = -dz;
  } else if (rot === 270) {
    rx = dz;
    rz = -dx;
  }
  if (rx < 0 && rz < 0) return BEVEL.NW;
  if (rx > 0 && rz < 0) return BEVEL.NE;
  if (rx < 0 && rz > 0) return BEVEL.SW;
  return BEVEL.SE;
}

function rotAxis(axis: 'x' | 'z' | undefined, rot: Rot90): 'x' | 'z' | undefined {
  if (!axis) return undefined;
  return rot === 90 || rot === 270 ? (axis === 'x' ? 'z' : 'x') : axis;
}

/** Footprint dimensions after rot90. */
export function rotatedSize(w: number, d: number, rot: Rot90): { w: number; d: number } {
  return rot === 90 || rot === 270 ? { w: d, d: w } : { w, d };
}

/** Transform a local tile point (lx, lz) inside [0..W-1]x[0..D-1] to rotated local tile coords. */
function xformTile(
  lx: number,
  lz: number,
  W: number,
  D: number,
  rot: Rot90,
  mirrorX: boolean,
): [number, number] {
  const mx = mirrorX ? W - 1 - lx : lx;
  switch (rot) {
    case 0:
      return [mx, lz];
    case 90:
      return [D - 1 - lz, mx];
    case 180:
      return [W - 1 - mx, D - 1 - lz];
    case 270:
      return [lz, W - 1 - mx];
  }
}

/** Transform an inclusive local tile rect to world tile rect. */
function xformRect(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  W: number,
  D: number,
  ox: number,
  oz: number,
  rot: Rot90,
  mirrorX: boolean,
): { x0: number; z0: number; x1: number; z1: number } {
  const [ax, az] = xformTile(x0, z0, W, D, rot, mirrorX);
  const [bx, bz] = xformTile(x1, z1, W, D, rot, mirrorX);
  return {
    x0: ox + Math.min(ax, bx),
    z0: oz + Math.min(az, bz),
    x1: ox + Math.max(ax, bx),
    z1: oz + Math.max(az, bz),
  };
}

/** Transform a continuous local coordinate (e.g. lamp/anchor at tile float) to world coords. */
function xformFloat(
  lx: number,
  lz: number,
  W: number,
  D: number,
  ox: number,
  oz: number,
  rot: Rot90,
  mirrorX: boolean,
): [number, number] {
  const mx = mirrorX ? W - lx : lx;
  switch (rot) {
    case 0:
      return [ox + mx, oz + lz];
    case 90:
      return [ox + (D - lz), oz + mx];
    case 180:
      return [ox + (W - mx), oz + (D - lz)];
    case 270:
      return [ox + lz, oz + (W - mx)];
  }
}

/** Stamp a BuildingPrefab onto `b` with rotation, mirroring, skinning, and explicit area/facade styles. */
export function stampBuilding(
  b: LevelBuilder,
  prefab: BuildingPrefab,
  skins: Map<string, BuildingSkin>,
  opts: StampOpts,
): StampResult {
  const rot: Rot90 = opts.rot ?? 0;
  const mirrorX = Boolean(opts.mirrorX);
  const baseLv = opts.lv ?? b.storey;
  const ox = opts.x;
  const oz = opts.z;
  const { w: rw, d: rd } = rotatedSize(prefab.w, prefab.d, rot);
  const savedLv = b.storey;

  // Resolve BuildingSkin
  const skinKey = typeof opts.skin === 'string' ? opts.skin : (opts.skin?.id ?? prefab.defaultSkin);
  const baseSkin = skins.get(skinKey);
  if (!baseSkin) {
    throw new Error(`Unknown BuildingSkin '${skinKey}' for prefab '${prefab.id}'`);
  }
  const mergedRooms: BuildingSkin['rooms'] = {};
  for (const [role, entry] of Object.entries(baseSkin.rooms)) {
    mergedRooms[role] = { ...entry };
  }
  if (typeof opts.skin === 'object' && opts.skin.rooms) {
    for (const [role, entry] of Object.entries(opts.skin.rooms)) {
      mergedRooms[role] = { ...(mergedRooms[role] ?? {}), ...entry };
    }
  }
  const skin: BuildingSkin = {
    id: baseSkin.id,
    facade: {
      ...baseSkin.facade,
      ...(typeof opts.skin === 'object' ? opts.skin.facade : undefined),
    },
    rooms: mergedRooms,
    propSkins: {
      ...(baseSkin.propSkins ?? {}),
      ...(typeof opts.skin === 'object' ? opts.skin.propSkins : undefined),
    },
  };

  if (opts.doors) {
    const validSockets = new Set([
      ...prefab.openings.map((o) => o.socket),
      ...(prefab.internalDoors ?? []).map((o) => o.socket),
    ]);
    for (const key of Object.keys(opts.doors)) {
      if (!validSockets.has(key)) {
        throw new Error(`Unknown opening socket '${key}' on prefab '${prefab.id}'`);
      }
    }
  }

  const rx = (x0: number, z0: number, x1: number, z1: number) =>
    xformRect(x0, z0, x1, z1, prefab.w, prefab.d, ox, oz, rot, mirrorX);

  const worldRect = { x0: ox, z0: oz, x1: ox + rw - 1, z1: oz + rd - 1, lv: baseLv };
  const wallH = prefab.wallH ?? prefab.storeys * STOREY;
  const wallKind = prefab.wallKind ?? WALL.BUILDING;

  try {
    // 1. Solid outer shell on base storey (upper perimeter walls continue automatically via finishStoreys()
    // so multi-storey facades form a single continuous stack up to `wallH` and gable roofs sit at the real top).
    b.level(baseLv);
    b.fill(worldRect.x0, worldRect.z0, worldRect.x1, worldRect.z1);
    b.walls(worldRect.x0, worldRect.z0, worldRect.x1, worldRect.z1, wallKind, wallH);
    b.facadeStyle(worldRect.x0, worldRect.z0, worldRect.x1, worldRect.z1, {
      ...skin.facade,
      ...(skin.facade.ridgeAxis ? { ridgeAxis: rotAxis(skin.facade.ridgeAxis, rot) } : {}),
      storeys: prefab.storeys,
    });

    // 2. Carve rooms & apply explicit AreaStyle / DressingKit overrides
    const rooms: StampResult['rooms'] = {};
    for (const rm of prefab.rooms) {
      const r = rx(rm.x0, rm.z0, rm.x1, rm.z1);
      const rs = skin.rooms[rm.role];
      const lv = baseLv + rm.lv;
      b.level(lv);
      b.carve(r.x0, r.z0, r.x1, r.z1, rs?.floor ?? rm.floor);
      if (rs?.area || rs?.dressing) {
        b.areaStyle(r.x0, r.z0, r.x1, r.z1, rs.area ?? 'none', rs.dressing);
      }
      rooms[rm.id] = { ...r, lv };
    }

    // Fill any uncarved upper-storey interior cells sitting over carved lower rooms
    // (perimeter cells stay untouched so finishStoreys merges them into continuous auto-walls).
    for (let k = 1; k < prefab.storeys; k++) {
      const lv = baseLv + k;
      b.level(lv);
      for (let z = worldRect.z0 + 1; z <= worldRect.z1 - 1; z++) {
        for (let x = worldRect.x0 + 1; x <= worldRect.x1 - 1; x++) {
          if (b.isTouched(x, z, lv)) continue;
          const below = (lv - 1) * b.W * b.H + z * b.W + x;
          if (b.floor[below] !== F.NONE) {
            b.fill(x, z, x, z);
            b.walls(x, z, x, z, wallKind, STOREY);
          }
        }
      }
    }

    // 3. Internal partitions / pillars & upper-storey air cutouts (mezzanines/balconies)
    if (prefab.fills) {
      for (const fl of prefab.fills) {
        const r = rx(fl.x0, fl.z0, fl.x1, fl.z1);
        b.level(baseLv + fl.lv);
        b.fill(r.x0, r.z0, r.x1, r.z1);
        b.walls(r.x0, r.z0, r.x1, r.z1, wallKind, STOREY);
      }
    }
    if (prefab.opens) {
      for (const op of prefab.opens) {
        const r = rx(op.x0, op.z0, op.x1, op.z1);
        b.level(baseLv + op.lv);
        b.open(r.x0, r.z0, r.x1, r.z1);
      }
    }
    if (prefab.bevels) {
      for (const bv of prefab.bevels) {
        const r = rx(bv.x, bv.z, bv.x, bv.z);
        b.bevel(r.x0, r.z0, rotBevel(bv.corner, rot, mirrorX), baseLv + bv.lv);
      }
    }
    if (prefab.railStyles) {
      for (const rs of prefab.railStyles) {
        const r = rx(rs.x0, rs.z0, rs.x1, rs.z1);
        b.railStyle(r.x0, r.z0, r.x1, r.z1, rs.style, baseLv + rs.lv);
      }
    }

    // 4. Stairs & ladders (LevelBuilder.stairs/ladder automatically opens the lv+1 stairwell cutout)
    if (prefab.stairs) {
      for (const st of prefab.stairs) {
        const r = rx(st.x0, st.z0, st.x1, st.z1);
        const dir = rotDir(st.dir, rot, mirrorX);
        b.level(baseLv + st.lv);
        if (st.ladder) {
          if (r.x0 !== r.x1 || r.z0 !== r.z1) {
            throw new Error(`Ladder rect must be 1x1 on prefab '${prefab.id}'`);
          }
          b.ladder(r.x0, r.z0, dir, st.floor ?? F.CONCRETE, st.style);
        } else {
          b.stairs(r.x0, r.z0, r.x1, r.z1, dir, st.floor ?? F.CONCRETE, st.style);
        }
      }
    }

    // 5. Exterior Openings & Internal Doors
    const doors: Record<string, number> = {};
    const openSockets = new Set<string>();
    const allOpenings = [...prefab.openings, ...(prefab.internalDoors ?? [])];
    for (const op of allOpenings) {
      const mode = opts.doors?.[op.socket] ?? op.kind;
      if (mode === 'walled') continue;
      openSockets.add(op.socket);
      const r = rx(op.x0, op.z0, op.x1, op.z1);
      b.level(baseLv + op.lv);
      if (mode === 'open') {
        b.carve(r.x0, r.z0, r.x1, r.z1, op.floor ?? F.INTERIOR);
      } else {
        if (op.floor !== undefined) b.carve(r.x0, r.z0, r.x1, r.z1, op.floor);
        doors[op.socket] = b.door(r.x0, r.z0, r.x1, r.z1, mode, op.label);
      }
    }

    // 6. Props (with rotated footprint, rotated yaw, and skin role lookup)
    if (prefab.props) {
      const yawDelta = (rot * Math.PI) / 180;
      for (const p of prefab.props) {
        const r = rx(p.x, p.z, p.x + p.w - 1, p.z + p.d - 1);
        const w = r.x1 - r.x0 + 1;
        const d = r.z1 - r.z0 + 1;
        const skinVal = (p.role ? skin.propSkins?.[p.role] : undefined) ?? p.skin;
        let propRot = p.rot;
        if (propRot !== undefined) {
          if (mirrorX) {
            // Mirror across X axis: Z-forward props flip yaw sign; the plain bench model (seat along x) flips across
            // PI/2. A bench drawn with a blueprint look faces along rot like every other blueprint.
            propRot = p.type === 'bench' && !p.look ? Math.PI - propRot : -propRot;
          }
          propRot -= yawDelta;
        }
        b.level(baseLv + p.lv);
        b.prop(p.type, r.x0, r.z0, w, d, {
          ...(p.color !== undefined ? { color: p.color } : {}),
          ...(propRot !== undefined ? { rot: propRot } : {}),
          ...(p.look ? { look: p.look } : {}),
          ...(skinVal !== undefined ? { skin: skinVal } : {}),
          ...(p.big ? { big: p.big } : {}),
        });
      }
    }

    // 6b. Optional architectural decos (portico arches, station canopies, signs)
    if (prefab.decos) {
      const yawDelta = (rot * Math.PI) / 180;
      for (const dc of prefab.decos) {
        if (dc.ifSocketOpen && !openSockets.has(dc.ifSocketOpen)) continue;
        const [wx, wz] = xformFloat(dc.x, dc.z, prefab.w, prefab.d, ox, oz, rot, mirrorX);
        const endPt =
          dc.x1 !== undefined && dc.z1 !== undefined
            ? xformFloat(dc.x1, dc.z1, prefab.w, prefab.d, ox, oz, rot, mirrorX)
            : undefined;
        let decRot = dc.rot;
        if (decRot !== undefined) {
          let rr = mirrorX ? -decRot : decRot;
          rr -= yawDelta;
          decRot = rr;
        }
        b.level(baseLv + dc.lv);
        b.deco(dc.kind, wx, wz, {
          ...(endPt ? { x1: endPt[0], z1: endPt[1] } : {}),
          ...(dc.w !== undefined ? { w: dc.w } : {}),
          ...(dc.h !== undefined ? { h: dc.h } : {}),
          ...(dc.d !== undefined ? { d: dc.d } : {}),
          ...(dc.y !== undefined ? { y: dc.y } : {}),
          ...(decRot !== undefined ? { rot: decRot } : {}),
          ...(dc.color !== undefined ? { color: dc.color } : {}),
          ...(dc.style !== undefined ? { style: dc.style } : {}),
          ...(dc.text !== undefined ? { text: dc.text } : {}),
        });
      }
    }

    // 7. Lamps
    if (prefab.lamps) {
      for (const lm of prefab.lamps) {
        const [lx, lz] = xformFloat(lm.x, lm.z, prefab.w, prefab.d, ox, oz, rot, mirrorX);
        b.level(baseLv + lm.lv);
        b.lamp(lx, lz);
      }
    }

    // 8. Named anchors
    const anchors: StampResult['anchors'] = {};
    if (prefab.anchors) {
      for (const [k, a] of Object.entries(prefab.anchors)) {
        const [ax, az] = xformFloat(a.x, a.z, prefab.w, prefab.d, ox, oz, rot, mirrorX);
        anchors[k] = { x: ax, z: az, lv: baseLv + a.lv };
      }
    }

    return { rect: worldRect, doors, rooms, anchors };
  } finally {
    b.level(savedLv);
  }
}
