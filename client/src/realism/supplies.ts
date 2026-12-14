import { WEAPONS } from '../../../shared/constants';
import type { Model } from './stock';
import {
  Supply,
  carrier,
  zipRoll,
  plastic,
  strip,
  graphite,
  iron,
  chalk,
  ink,
  paper,
  tagColour,
  smallMed,
  trauma,
  stores,
  vest,
} from './supply';
import { salvage } from './lost';
import { inventoryArt } from './carry';
import type { ItemId } from './workshop';
import { M, add, type V } from './forge';
import { canvas, leather, weave } from './garments';
import type { Geo } from '../geo';
export const supplyList = [
  'ammo',
  'medkit',
  'armor',
  'plaster',
  'cocoa',
  'espresso',
  'vitamins',
  'medicine',
  'fuel',
  'jug',
  'coupling',
  'staffToken',
  'tankerValve',
  'powerCell',
  'carBattery',
  'drum',
  'tape',
  'fuse',
  'key',
  'keycard',
  'part',
] as const;
export function itemGeo(key: string, near: boolean): Geo {
  const f = new Supply(near);
  switch (key) {
    case 'ammo':
      stores(f);
      break;
    case 'armor':
      vest(f);
      break;
    case 'medkit':
      trauma(f);
      break;
    case 'plaster':
    case 'vitamins':
    case 'espresso':
    case 'cocoa':
    case 'medicine':
      smallMed(f, key);
      break;
    default:
      salvage(f, key);
  }
  return f.g;
}
/** One rigid piece in the world. World items never need first-person
 * engraving density, but keep all contours and the same colour schemes. */
function fieldPack(id: ItemId, near: boolean) {
  const art = inventoryArt(id, false);
  const f = new Supply(near);
  const weapon = WEAPONS.find((w) => w.id === id)!;
  const accent = weapon.thrown ? 0xe77d37 : weapon.tier === 2 ? 0xf3a343 : 0x78b0de;
  const loose = new Supply(near);
  const lay = ([x, y, z]: V): V => [z, x, y];
  const addPart = (mesh: Geo, p: V) => {
    if (weapon.thrown) loose.put(mesh, [p[0], -p[2], p[1]], 0, Math.PI / 2);
    else loose.place(mesh, (v) => lay(add(v, p)), lay);
  };
  addPart(art.body, [0, 0, 0]);
  for (const part of art.parts) addPart(part.mesh, part.origin);
  const { lo, hi } = extent(loose.g);
  const size = Math.max(0.452, hi[0] - lo[0] + 0.063);
  const depth = Math.max(0.338, hi[2] - lo[2] + 0.051);
  const tall = weapon.thrown ? 0.203 : weapon.melee ? 0.219 : 0.274;
  f.case(
    size,
    tall,
    depth,
    weapon.thrown ? 0x675949 : weapon.tier === 2 ? 0x635844 : 0x495053,
    accent,
    weapon.thrown ? 'FRAGILE' : 'RECLAIM',
  );
  f.block(canvas(0x302e29), [0, tall + 0.004, 0], [size - 0.027, 0.013, depth - 0.033], 0.005);
  const onCase = tall + 0.01;
  const x = -(hi[0] + lo[0]) / 2,
    z = -(hi[2] + lo[2]) / 2;
  if (weapon.thrown) {
    const a = id === 'duck' ? 2.49 : id === 'firebomb' ? 1.83 : 0;
    f.put(loose.g, [x, onCase - lo[1], z], a);
    if (id === 'rattle')
      f.lathe(
        leather(0x655949),
        [x, onCase, z],
        1,
        [
          [0, 0.068],
          [0.014, 0.061],
          [0.017, 0.036],
          [0.021, 0.03],
          [0.021, 0.016],
          [0, 0.016],
        ],
        18,
        false,
        true,
      );
  } else f.put(loose.g, [x, onCase - lo[1], z]);
  for (const s of [-1, 1])
    f.block(
      strip(accent),
      [s * (size * 0.5 - 0.043), onCase + 0.001, depth * 0.5 - 0.052],
      [0.042, 0.0018, 0.047],
    );
  return f.g;
}
export function extent(g: Geo) {
  const { pos } = g;
  const lo: V = [Infinity, Infinity, Infinity],
    hi: V = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    const d = i % 3;
    lo[d] = Math.min(lo[d], pos[i]);
    hi[d] = Math.max(hi[d], pos[i]);
  }
  return { lo, hi };
}
export function supplies(key: string): Model {
  const weapon = WEAPONS.find((w) => w.id === key);
  return {
    key: 'supply/' + key,
    radius: 0.72,
    detail: weapon ? Infinity : 10,
    build: (near: boolean) => {
      if (weapon) return fieldPack(weapon.id, near);
      const goods = itemGeo(key, near);
      if (['coupling', 'drum', 'jug', 'fuel', 'armor', 'ammo', 'medkit'].includes(key))
        return goods;
      const f = new Supply(near);
      const med = ['plaster', 'vitamins', 'medicine', 'cocoa', 'espresso'].includes(key);
      const coffee = key === 'cocoa' || key === 'espresso';
      const y = coffee
        ? carrier(f, tagColour(key))
        : key === 'plaster'
          ? zipRoll(f, tagColour(key))
          : f.case(
              0.431,
              0.253,
              0.343,
              med ? 0xb3ad98 : 0x666057,
              tagColour(key),
              med ? 'FIRST AID' : 'SALVAGE',
            ) + 0.009;
      if (!coffee && key !== 'plaster')
        f.block(weave(med ? 0x485454 : 0x353331), [0, y - 0.006, 0], [0.395, 0.012, 0.304], 0.003);
      f.put(goods, [0, y, 0], coffee ? -0.277 : med ? 0.128 : -0.15, 0, 0, med ? 1.31 : 1);
      const alert = strip(tagColour(key));
      if (med) {
        f.cross(alert, -0.132, y + 0.0008, -0.076, 0.062, true);
        f.cross(alert, 0.141, y + 0.0008, 0.064, 0.064, true);
      } else {
        for (const s of [-1, 1]) f.stamp(alert, s * 0.158, y + 0.001, 0.011, 0.016, 0.226, true);
      }
      if (near) {
        if (key === 'plaster' || key === 'vitamins') {
          // Gauze roll, torn strip and a second flat sealed dressing.
          const pad = new Supply(true);
          pad.block(paper(0xd7cfae), [0, 0.008, 0], [0.145, 0.016, 0.068], 0.006);
          pad.stamp(paper(0x6c8772), 0, 0.0167, -0.021, 0.135, 0.016, true);
          pad.print(ink, 'G  14', 0, 0.0167, 0.008, 0.011, true);
          f.put(pad.g, [0.038, y, -0.089], -0.157);
          f.lathe(
            canvas(0xccc2a5),
            [-0.109, y, 0.066],
            1,
            [
              [0, 0.038],
              [0.05, 0.038],
              [0.053, 0.034],
              [0.053, 0.022],
              [0.049, 0.019],
              [0, 0.019],
            ],
            18,
            false,
            true,
          );
        }
        if (coffee) {
          for (let i = 0; i < 3; i++) {
            const sachet = new Supply(true);
            sachet.block(
              paper(i === 2 ? 0xe1ceaa : 0x987051),
              [0, 0.003, 0],
              [0.048, 0.006, 0.094],
              0.002,
            );
            sachet.print(ink, 'CAFE', 0, 0.0064, 0, 0.01, true);
            f.put(sachet.g, [0.097, y + i * 0.006, 0.007], 0.33 - i * 0.23);
          }
        }
      }
      return f.g;
    },
  };
}
