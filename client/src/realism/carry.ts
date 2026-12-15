// Port authority, coast service and rescue equipment. Invented closed shells
// and animation pivots for the existing inventory. -Z is forward.
import {
  M,
  add,
  sub,
  mix,
  mad,
  mul,
  unit,
  cross,
  tint,
  tau,
  clamp,
  samplePath,
  type Point,
  type V,
  type Paint,
} from './forge';
import {
  Project,
  Shop,
  oxide,
  machined,
  grip,
  light,
  varnish,
  black,
  dark,
  edge,
  pale,
  brass,
  lacquer,
  tire,
  mark,
  charcoal,
  up,
  right,
  rear,
  sides,
  type ItemId,
  type Equipment,
} from './workshop';
import { salvaged, trinket } from './relics';
import { letter } from './lettering';
const { sin, cos, PI, abs, min, max, round } = Math;
const mint = light(0x73c9a4),
  orange = light(0xc96f2a),
  aged = oxide(0x766044),
  dull = oxide(0x474b4a);
const patina = machined(0x665e51),
  umber = grip(0x423c32);
function handle(f: Shop, variant: number, c: Paint = tire) {
  const natural = variant === 1,
    chunk = variant === 3;
  const bottom = chunk ? -112 : -101;
  const wrap = natural ? varnish(0x80503a) : c;
  const w = chunk ? 19 : 17;
  f.loft(
    black,
    [
      [bottom, w, 28, 0, 23, 0.517],
      [bottom + 6, w + 1, 31, 0, 22, 0.58],
      [bottom + 22, w, 26, 0, 18, 0.64],
      [-34, w - 1, 24, 0, 5, 0.71],
      [-9, w - 1, 27, 0, 2, 0.67],
      [6, w + 1, 37, 0, 3, 0.61],
      [18, w + 1, 37, 0, 3, 0.68],
    ],
    f.near ? 22 : 12,
  );
  f.loft(
    wrap,
    [
      [bottom + 8, w + 0.8, 30, 0, 23, 0.611],
      [bottom + 14, w + 2, 31, 0, 22, 0.564],
      [-58, w + 1, 26, 0, 13, 0.576],
      [-26, w + 0.4, 28, 0, 5, 0.617],
      [-18, w + 1, 29, 0, 3, 0.6],
      [-13, w + 1, 28, 0, 1, 0.647],
    ],
    f.near ? 30 : 14,
  );
  f.loft(
    oxide(0x343532),
    [
      [bottom - 7, w, 31, 0, 22, 0.46],
      [bottom - 5, w + 2, 33, 0, 22, 0.466],
      [bottom + 2, w + 2, 32, 0, 22, 0.492],
      [bottom + 5, w, 31, 0, 22, 0.52],
    ],
    f.near ? 20 : 12,
  );
  for (const s of sides) {
    if (f.near) {
      f.flank(natural ? lacquer : grip(0x343432), s * (w + 1), 1.9, [
        [-14, -23],
        [14, -21],
        [37, bottom + 19],
        [3, bottom + 14],
        [-9, -61],
      ]);
      for (let i = 0; i < 12; i++)
        f.stripe(
          s,
          w + 3.01,
          -31 - i * 4,
          -10 + i * 1.08,
          1,
          19 + i * 0.7,
          -0.19,
          natural ? varnish(0x70432c) : oxide(0x292b2a),
        );
      f.rivet(w + 3, -28, 3, 3.1, s, edge);
      f.rivet(w + 3, bottom + 21, 16, 3.5, s, edge);
    }
  }
  // Rolled guard band clear of the knuckles.
  f.cable(
    dark,
    [
      [0, -18, -11],
      [0, -34, -38],
      [0, -32, -69],
      [0, -12, -78],
      [0, 9, -82],
    ],
    6.3,
  );
  f.flank(oxide(0x393b38), 0, 6, [
    [-52, 4],
    [-46, -15],
    [-38, -21],
    [-34, -17],
    [-39, -11],
    [-40, 7],
  ]);
}
function alignment(f: Shop, h: number, fore: number, back: number, colour: Paint = mint) {
  // Three luminous references remain below the crosshair in sighted view.
  f.slab(black, back - 8, back + 9, 34, h - 12, 10, 1.4);
  for (const s of sides) {
    f.panel(dark, [
      [back - 9, 4, h - 11, h - 6, 1, s * 11],
      [back - 1, 6, h - 10, h - 0.5, 1.5, s * 11],
      [back + 9.4, 6, h - 10, h - 0.5, 1.6, s * 11],
      [back + 10, 5, h - 9, h - 1, 1, s * 11],
    ]);
    f.pipe(charcoal, back + 9, back + 10.57, h - 5.7, 2.63, s * 10.1, 12);
    f.pipe(colour, back + 10.54, back + 10.88, h - 5.7, 1.83, s * 10.1, 13);
  }
  f.slab(black, fore - 8, fore + 9, 13, h - 11, 7, 1);
  f.flank(dark, 0, 3.4, [
    [fore - 8, h - 8],
    [fore - 3, h - 0.48],
    [fore + 9, h - 0.48],
    [fore + 11, h - 10],
  ]);
  f.pipe(colour, fore + 9, fore + 10, h - 3.6, 1.68, 0, 12);
}
function codeplate(
  f: Shop,
  s: number,
  x: number,
  y: number,
  z: number,
  name: string,
  variant: number,
) {
  if (!f.near) return;
  f.block(black, [s * x, y, z], [1.2, 12, 49], 0.43);
  f.block(machined(0x655f52), [s * (x + 0.56), y, z], [0.4, 9.6, 46], 0.15);
  f.label(s, x + 0.785, y + 1.16, z, name, 4.2);
  f.label(s, x + 0.798, y - 2.695, z, 'MB-0' + variant + '  76', 1.93, black, 0.211);
  for (const j of sides) f.rivet(x + 0.761, y, z + 21 * j, 1.098, s, edge);
}
export function compact(f: Project) {
  const v = f.id === 'magnum' ? 1 : f.id === 'deagle' ? 2 : 0;
  const coat = v === 0 ? oxide(0x3d4243) : v === 1 ? oxide(0x493e34) : oxide(0x5e615d);
  const top = v === 0 ? machined(0x53595a) : v === 1 ? machined(0x8e7e63) : machined(0xa69d8e);
  const tip = [-196, -251, -224][v];
  const w = [18, 22, 21][v],
    h = [62, 65, 71][v],
    back = v === 2 ? 54 : 47;
  f.sight = h + 14.5;
  f.left = -16;
  f.front = [0, h - 21, tip - 9];
  handle(f, v, v === 2 ? grip(0x493b30) : tire);
  f.panel(coat, [
    [tip + 7, 13, 14, h - 31, 4],
    [tip + 12, 16, 9, h - 28, 4],
    [-106, w + 1, 6, h - 29, 4],
    [-79, w + 1, -1, h - 30, 4],
    [-56, w + 1, 3, h - 28, 5],
    [17, w + 1, -3, h - 27, 3],
    [32, w, 2, h - 29, 3],
    [49, w - 2, 9, h - 29, 4],
    [56, 13, 19, h - 31, 3],
  ]);
  f.slab(black, tip + 22, 34, w * 2 + 1, h - 31, 6, 1.4);
  f.slab(dark, tip + 18, -89, 32, 6, 11, 2);
  for (let i = 0; i < (v ? 6 : 4); i++) f.block(black, [0, 1, -98 - 11 * i], [35, 6, 6], 1);
  for (const s of sides) {
    f.rivet(w + 1, 12, -22, 5.1, s, pale);
    f.rivet(w + 1, 12, 22, 3.7, s, black);
    f.flank(black, s * (w + 0.72), 1.37, [
      [-72, 9],
      [-61, 19],
      [-33, 19],
      [-32, 14],
      [-46, 7],
    ]);
    f.flank(edge, s * (w + 2.16), 0.92, [
      [-62, 12],
      [-57, 17],
      [-36, 17],
      [-36, 13],
    ]);
    if (f.near)
      for (let i = 0; i < 8; i++) f.stripe(s, w + 3.11, 15, -57 + 2.67 * i, 3, 1, -0.11, dark);
    if (!v || v === 2) {
      f.flank(dark, s * (w + 0.3), 1.8, [
        [-8, 24],
        [8, 13],
        [17, 13],
        [18, 20],
        [4, 27],
      ]);
      f.rivet(w + 2.4, 19, 11, 2.32, s, black);
    }
    if (f.near) f.label(s, w + 1.044, 16, -94, 'Q  07', 4.7, pale);
  }
  // Individual animation islands share silhouettes with the world LOD.
  f.piece('shift', [0, h - 19, -44], (slide) => {
    slide.panel(top, [
      [tip + 3, w - 4, h - 27, h - 5, 4],
      [tip + 7, w - 1, h - 29, h - 2, 5],
      [tip + 21, w, h - 29, h, 6],
      [-64, w, h - 29, h, 6],
      [15, w, h - 29, h, 5],
      [back - 6, w, h - 29, h - 2, 6],
      [back, w - 3, h - 27, h - 5, 4],
    ]);
    slide.pipe(black, tip - 3, tip + 19, h - 18, 12.4, 0, 24);
    slide.recess([0, h - 18, tip - 3], 2, 12.7, edge, -1);
    slide.pipe(black, back - 4, back + 1, h - 16, 11, 0, 29);
    slide.recess([0, h - 16, back + 1], 2, 9.1, dull);
    slide.pipe(top, back + 1, back + 2, h - 16, 4, 0, 13);
    slide.pipe(black, back + 1.95, back + 2.47, h - 16, 1.54, 0, 9);
    if (slide.near) {
      for (const s of sides) slide.pipe(black, back - 0.6, back + 0.36, h - 16, 1.63, s * 11.7, 11);
    }
    for (const s of sides) {
      if (v !== 1) {
        codeplate(
          slide,
          s,
          w + 0.1,
          h - 15,
          v === 0 ? -95 : -89,
          v === 0 ? 'M-15 PORT' : 'RELAY 7',
          v + 1,
        );
        const cuts = slide.near ? 13 : 6;
        for (let i = 0; i < cuts; i++) {
          const z = back - 18 - i * (slide.near ? 4.56 : 8.42);
          slide.flank(i % 3 ? dark : oxide(0x292a28), s * (w + 0.15), 0.63, [
            [z - 4, h - 24],
            [z + 2, h - 8],
            [z + 4.3, h - 8],
            [z - 1.7, h - 24],
          ]);
          slide.stripe(s, w + 0.84, h - 16, z - 1.97, 14, 0.47, 0.378, edge);
        }
        for (let i = 0; i < (slide.near ? 5 : 2); i++) {
          const z = tip + 32 + 8 * i;
          slide.flank(dark, s * (w - 0.01), 0.8, [
            [z - 3, h - 24],
            [z + 3, h - 8],
            [z + 6, h - 8],
            [z, h - 24],
          ]);
        }
      } else slide.label(s, w + 0.12, h - 15, -169, 'NORTHERN   VII', 6.31);
    }
    // Scalloped anti-glare insert.
    slide.slab(black, tip + 16, back - 20, 16, h - 0.39, 2.9, 0.66);
    if (slide.near) {
      for (let i = 0; i < 5; i++)
        slide.block(dull, [i * 2.52 - 5.04, h + 1, -91], [1.13, 0.695, 136], 0.223);
      slide.stamp(0, h + 1.719, -146, 'Q  04', 2.73, mark);
    }
    slide.block(black, [0, h - 3.2, -54], [w * 1.52, 9, 53], 2);
    slide.slab(v === 2 ? oxide(0x635c50) : dull, -76, -32, w * 1.24, h + 0.613, 4.8, 0.97);
    if (slide.near) {
      for (const s of sides) slide.block(black, [s * 9, h + 2.99, -52], [1.08, 0.33, 33], 0.125);
      slide.stamp(0, h + 3.09, -48, 'M/B', 4.6, mark);
      slide.stamp(0, h + 3.13, -58, '76', 3.4, mark);
    }
    alignment(slide, h + 14, tip + 31, back - 14, v === 1 ? orange : mint);
  });
  if (v === 1) {
    f.piece('rotor', [0, 27, -64], (g) => {
      g.pipe(oxide(0x413d35), -108, -22, 27, 31);
      g.pipe(patina, -105, -98, 27, 32.14);
      g.pipe(black, -37, -29, 27, 32.71);
      g.flute(27, -96, -42, 30, 10, 7.6, machined(0x665846));
    });
  }
  if (v === 2) {
    f.slab(dark, tip + 11, -108, 36, -2, 21, 6);
    f.pipe(aged, tip + 6, -92, -7, 11.6);
    for (const s of sides) {
      f.block(patina, [s * 18, -1, tip + 63], [2.3, 11, 82], 0.8);
      f.label(s, 19.26, -1, tip + 63, 'BAY   SERVICE', 4.6);
    }
    for (const s of sides) {
      f.flank(varnish(0x583123), s * 18, 2, [
        [2, -23],
        [18, -28],
        [39, -77],
        [23, -91],
        [3, -82],
        [-6, -56],
      ]);
      f.rivet(20, -51, 15, 7.4, s, brass);
    }
  }
  f.slab(dark, 28, 51, 36, 12, 19, 4);
  f.block(black, [0, 12, 51], [22, 12, 2.78], 0.83);
  if (f.near) {
    for (let i = 0; i < 3; i++) f.block(edge, [0, 9 + i * 3, 52.67], [16, 1.33, 0.723], 0.29);
  }
  f.piece('cell', [0, -92, 22], (g) => {
    // Expose the dark insert in the gloved hand's silhouette.
    g.loft(
      oxide(0x3c3c3b),
      [
        [-111, 14, 22, 0, 22, 0.42],
        [-103, 14, 22, 0, 22, 0.42],
        [-48, 13, 21, 0, 12, 0.467],
        [-31, 11, 19, 0, 8, 0.596],
        [-25, 9, 17, 0, 8, 0.63],
      ],
      f.near ? 16 : 9,
    );
    if (f.near)
      for (const s of sides) {
        for (let j = 0; j < 5; j++) g.rivet(13.1, -48 - 9 * j, 14 + j * 1.45, 1.95, s, black);
        g.stripe(s, 13.55, -69, 3, 39, 2.4, -0.177, patina);
      }
    g.slab(black, -8, 51, 30, -111, 12, 2);
    g.slab(coat, -7, 51, 35, -116, 7, 2);
    g.block(brass, [0, -116, 51.7], [13, 2, 2], 0.4);
  });
}

// Choose the maker explicitly, including shared model families. A new
// inventory ID must have a deliberate silhouette at both detail levels.
const makers = {
  pistol: compact,
  magnum: compact,
  deagle: compact,
  bat: salvaged,
  machete: salvaged,
  duck: trinket,
  rattle: trinket,
  firebomb: trinket,
  bubble: suds,
  minigun: station,
  cannon: station,
  rockets: station,
  splash: station,
  smg: field,
  shotgun: field,
  rifle: field,
  autoshotgun: field,
  launcher: field,
  stargazer: field,
} satisfies Record<ItemId, (f: Project) => void>;

export function inventoryArt(id: ItemId, near: boolean) {
  const f = new Project(id, near);
  makers[id](f);
  return f.finish();
}

// Different side profiles and furniture for waterfront salvage, the old
// electric works, transit police and the observatory. The maker's mark is
// repeated on small props throughout the same districts.
function shoulder(f: Shop, c: Paint, long: boolean, lattice: boolean) {
  const end = long ? 268 : 199;
  const timber = c === lacquer;
  f.pipe(dark, 18, end - 12, 29, 17);
  f.pipe(patina, 25, 81, 29, 20);
  if (lattice) {
    for (const s of sides) {
      f.tube(
        black,
        [
          [s * 14, -1, 19],
          [s * 14, -8, 74],
          [s * 14, -29, end - 24],
        ],
        8,
        10,
      );
      f.flank(c, s * 16, 3.6, [
        [52, 36],
        [end - 9, 37],
        [end - 13, 19],
        [124, 16],
        [69, 21],
      ]);
      f.rivet(19.48, 27, end - 21, 5, s);
    }
  } else {
    f.panel(c, [
      [47, 17, -3, 38, 5],
      [59, 21, -3, 47, 8],
      [84, 22, 2, 49, 9],
      [132, 24, -18, 47, 9],
      [end - 27, 26, -67, 38, 12],
      [end - 10, 26, -69, 38, 11],
    ]);
    f.slab(timber ? varnish(0x65402b) : grip(0x343536), 84, end - 21, 46, 44, 18, 6);
    for (const s of sides) {
      if (!timber)
        f.flank(black, 23 * s, 3, [
          [127, 6],
          [151, 21],
          [end - 36, 18],
          [end - 34, -31],
          [end - 53, -32],
        ]);
      f.rivet(26, 11, end - 31, 4, s);
      if (f.near) {
        f.rivet(24, 28, 97, 3.5, s, edge);
        f.label(s, 24.83, 22, 161, timber ? 'WA-7' : '0821', 6.82, mark);
      }
    }
  }
  f.panel(black, [
    [end - 22, 23, -67, 35, 9],
    [end - 14, 28, -78, 43, 11],
    [end, 28, -78, 43, 10],
    [end + 6, 22, -72, 39, 8],
  ]);
  f.slab(tire, end + 2, end + 13, 46, -17, 101, 6);
  if (f.near)
    for (let i = 0; i < 9; i++)
      f.block(grip(0x464342), [0, -61 + i * 11, end + 12], [42, 5.4, 6], 2.1);
}
function comb(f: Shop, y: number, start: number, end: number, w = 31) {
  f.slab(black, start, end, w - 4, y - 3, 11, 2);
  const step = f.near ? 11 : 22;
  for (let j = start + 6; j < end - 5; j += step) {
    if (f.near)
      f.panel(dull, [
        [j - 3, w * 0.5 - 2, y - 2, y + 3, 1],
        [j - 2, w * 0.5, y - 2, y + 5, 2],
        [j + 2, w * 0.5, y - 2, y + 5, 2],
        [j + 3, w * 0.5 - 2, y - 2, y + 3, 1],
      ]);
    else f.block(dull, [0, y, j], [w, 8, 14]);
  }
}
function pack(f: Project, c: Paint, short: boolean, drum = false) {
  if (drum) {
    f.piece('cell', [0, -43, -113], (m) => {
      m.lathe(
        c,
        [0, -43, -113],
        0,
        [
          [-63, 42],
          [-53, 59],
          [-46, 63],
          [46, 63],
          [53, 59],
          [63, 42],
        ],
        m.near ? 32 : 13,
      );
      for (const s of sides) {
        m.recess([s * 63, -43, -113], 0, 41, edge, s);
        m.rivet(64, -43, -113, 23, s, black);
        m.rivet(67, -43, -113, 9, s, brass);
        if (m.near)
          for (let j = 0; j < 9; j++) {
            const u = (j * tau) / 9;
            m.rivet(64, -43 + 44 * sin(u), -113 + 44 * cos(u), 3.4, s);
          }
      }
    });
  } else {
    const low = short ? -119 : -148;
    f.piece('cell', [0, 0, -111], (m) => {
      const a = short ? 0 : -17;
      m.loft(
        c,
        [
          [low, 17, 33, 0, -123 + a, 0.42],
          [low + 14, 18, 34, 0, -119 + a, 0.44],
          [-67, 18, 32, 0, -111 + a * 0.53, 0.44],
          [-16, 18, 33, 0, -108, 0.44],
          [7, 18, 31, 0, -108, 0.44],
        ],
        m.near ? 24 : 13,
      );
      m.slab(black, -162 + a, -86 + a, 41, low + 6, 14, 3);
      m.slab(c, -149, -68, 48, -9, 31, 6);
      if (m.near) {
        for (const s of sides) {
          for (let j = 0; j < 3; j++) {
            const z = -129 + 19 * j;
            m.flank(dull, s * 18, 1.89, [
              [z, -26],
              [z + 6, -26],
              [z + 3 + a * 0.49, -69],
              [z - 6 + a, low + 22],
              [z - 12 + a, low + 22],
              [z - 3 + a * 0.49, -69],
            ]);
          }
          for (let j = 0; j < 4; j++)
            m.stripe(s, 20.1, -42 - j * 13, -89 + a * 0.15, 3.2, 6, 0.21, aged);
        }
      }
    });
  }
}
// Weather cap with a dielectric tint, etched ring and studio glints.
function scope(f: Shop, h: number, at: number, long: boolean) {
  const back = at + (long ? 154 : 53),
    front = at - (long ? 111 : 66);
  const lens = long ? 29 : 22;
  for (const z of [at - 36, at + 24]) {
    f.slab(black, z - 12, z + 16, 44, h - 25, 24, 5);
    f.pipe(dull, z - 9, z + 7, h, lens - 1);
    for (const s of sides) f.rivet(23, h - 22, z, 5, s, edge);
  }
  f.pipe(black, front, back, h, lens - 6, 0, 35);
  f.pipe(oxide(0x414547), front - 17, front + 29, h, lens + 6, 0, 33);
  f.recess([0, h, front - 17], 2, lens + 4, edge, -1);
  f.pipe(black, back - 39, back, h, lens + 3, 0, 38);
  f.pipe(oxide(0x413e37), back - 8, back - 6, h, lens + 4, 0, 37);
  f.recess([0, h, back + 0.81], 2, lens + 2, dull);
  f.oval(
    [0x31505a, M.window],
    [0, h, back + 0.68],
    [lens * 0.766, lens * 0.764, 3.2],
    f.near ? 30 : 13,
    f.near ? 12 : 5,
  );
  if (f.near) {
    f.flute(h, back - 35, back - 14, lens + 3, 32, 3.96, grip(0x2c2c2a));
    for (const s of sides) {
      f.label(s, lens + 3.13, h, front + 1, 'AX', 6);
      f.rivet(lens, h, at + 4, 11, s, black);
    }
    f.cable(
      machined(0x688087),
      [
        [-12, h + 7, back + 2.72],
        [-10, h + 10, back + 2.72],
        [-6, h + 11.3, back + 2.72],
      ],
      0.7,
    );
    f.lathe(
      dull,
      [0, h, at - 7],
      1,
      [
        [12, 12],
        [23, 12],
        [24, 15],
        [32, 15],
        [34, 12],
      ],
      24,
    );
    f.stamp(0, h + 34.22, at - 7, '+', 9);
  }
}
// Short open guide hoop. The centre is cut right through.
function hoop(f: Shop, center: number, z: number) {
  const r = 26;
  f.slab(dark, z - 26, z + 22, 52, center - 29, 19, 3);
  f.lathe(
    black,
    [0, center, z],
    2,
    [
      [-19, r - 1],
      [-17, r + 1],
      [16, r + 1],
      [19, r],
      [19, r - 4],
      [16, r - 6],
      [-18, r - 6],
      [-19, r - 4],
    ],
    f.near ? 36 : 17,
    false,
    true,
  );
  if (f.near) {
    f.lathe(
      dull,
      [0, center, z],
      2,
      [
        [16, r],
        [17, r + 1.26],
        [18, r + 1],
        [19, r],
        [19, r - 3],
        [18, r - 3],
      ],
      36,
      false,
      true,
    );
    f.lathe(
      grip(0x252522),
      [0, center, z],
      0,
      [
        [19, 12],
        [24, 13],
        [26, 13],
        [29, 11],
      ],
      19,
    );
    f.label(1, 29.1, center, z, '2', 6.71, mark);
    f.emboss(0, center - 29, z + 22.2, 'BAY', 5.1, mark);
  }
}

export function field(f: Project) {
  const short = f.id === 'smg',
    rescue = f.id === 'shotgun',
    auto = f.id === 'autoshotgun',
    optics = f.id === 'stargazer',
    tube = f.id === 'launcher';
  const length = short ? 422 : rescue ? 733 : auto ? 672 : optics ? 832 : tube ? 465 : 636;
  const heavy = auto || tube;
  const compact = short || tube;
  const wood = optics || rescue;
  const c = short
    ? oxide(0x545853)
    : rescue
      ? machined(0x494949)
      : auto
        ? oxide(0x533a2d)
        : optics
          ? oxide(0x353837)
          : tube
            ? oxide(0xa4572c)
            : oxide(0x5a5844);
  const trim = optics ? varnish(0x63432e) : rescue ? lacquer : tube ? aged : black;
  const brand = short
    ? 'BAY / CIVIC'
    : rescue
      ? 'RESCUE'
      : auto
        ? 'QUARRY'
        : optics
          ? 'OBS / 7'
          : tube
            ? 'HARBOR'
            : 'TRANSIT';
  const z = -length;
  const w = short ? 22 : heavy ? 32 : 27;
  const high = short ? 62 : heavy ? 78 : 72;
  const axis = high - 28;
  f.sight = high + 22;
  f.left = short ? 174 : tube ? 201 : rescue ? 242 : 220;
  f.front = [0, axis, z - 6];
  handle(f, wood ? 1 : 3);
  shoulder(f, wood ? lacquer : c, !compact, short || auto);
  f.panel(c, [
    [-182, w - 8, -1, high - 6, 5],
    [-172, w, heavy ? -19 : -9, high, 8],
    [-102, w, heavy ? -23 : -11, high, 6],
    [-72, w, -2, high, 5],
    [19, w, 2, high, 6],
    [48, w - 3, 10, high - 4, 8],
    [57, w - 7, 17, high - 9, 8],
  ]);
  f.slab(black, -171, 36, w * 2 + 1, high - 36, 6, 1.74);
  f.slab(dark, -162, 24, w * 2 + 3, high - 19, 28, 4);
  f.panel(black, [
    [16, w - 1, 12, high - 2, 9],
    [25, w + 1, 14, high, 6],
    [39, w + 1, 12, high, 6],
    [48, w - 2, 19, high - 2, 5],
  ]);
  f.recess([0, high - 21, 48], 2, 13, edge);
  for (const s of sides) {
    f.rivet(w + 1, high - 44, -87, 5.68, s, dark);
    f.rivet(w, high - 48, 1, 4.71, s, dull);
    f.rivet(w + 2, high - 22, -146, 4.1, s);
    f.flank(black, s * (w + 0.82), 1.11, [
      [-67, 11],
      [-48, 4],
      [-22, 9],
      [-23, 16],
      [-63, 17],
    ]);
    codeplate(f, s, w + 1.5, high - 21, -111, brand, 5);
    if (f.near) {
      f.stripe(s, w + 2.15, 13, -62, 4.1, 31, 0.14, edge);
      f.flank(machined(0x6c6253), s * (w + 1.96), 2.1, [
        [-18, high - 26],
        [-6, high - 8],
        [14, high - 9],
        [10, high - 28],
      ]);
      f.rivet(w + 4, high - 18, 6, 4.29, s, dark);
      f.label(s, w + 1.11, high - 43, -124, 'COMM / 80', 5.01, mark);
      for (let i = 0; i < 4; i++)
        f.stripe(s, w + 1.63, high - 20, -51 + i * 3.83, 19, 1.76, 0.29, patina);
      for (const z of [-163, -80, 14]) f.rivet(w + 0.476, 4, z, 3.1, s, dull);
    }
  }
  // Independent suspended lever on the camera-facing flank.
  f.piece('shift', [-w, high - 19, -47], (g) => {
    g.block(black, [-w - 4, high - 21, -61], [5, 17, 44], 1.9);
    g.rivet(w + 9, high - 21, -53, 8, -1, edge);
    g.block(grip(0x433f32), [-w - 14, high - 21, -53], [9, 14, 26], 2.8);
    if (g.near)
      for (let i = 0; i < 6; i++)
        g.stripe(-1, w + 18.7, high - 21, -63 + i * 3.64, 8.46, 1.613, 0.04, black);
  });
  if (!tube && !rescue) pack(f, short ? dark : oxide(0x434342), short, auto);
  if (tube) {
    f.piece('cell', [0, axis, -273], (g) => {
      g.pipe(oxide(0x783b26), z + 16, -145, axis, 59, 0, 39);
      for (const zz of [z + 27, z + 81, -232, -186]) {
        g.pipe(dark, zz - 8, zz + 8, axis, 63);
        g.pipe(oxide(0xb69b5b), zz + 8, zz + 12, axis, 61);
      }
      g.pipe(black, z + 3, z + 32, axis, 62);
      g.recess([0, axis, z + 3], 2, 59, edge, -1);
      for (const s of sides) {
        g.slab(patina, -364, -262, 5, axis, 44, 2, s * 58);
        g.label(s, 60.77, axis + 6, -313, 'LIFELINE', 10, mark);
        g.label(s, 60.79, axis - 8, -313, 'UNIT 06 / PORT', 5, black);
      }
    });
    f.slab(black, z + 56, -137, 31, axis + 58, 19, 4);
    f.slab(grip(0x2c302f), -328, -167, 82, -17, 33, 9);
    f.sight = axis + 92;
    f.slab(black, z + 55, z + 77, 21, axis + 72, 18, 4);
    f.slab(black, -33, -7, 31, axis + 72, 21, 3);
    alignment(f, f.sight, z + 66, -20, orange);
    f.slab(black, -173, 21, 41, high + 27, 53, 7);
    f.slab(c, -147, 9, 46, high + 21, 26, 6);
    f.stamp(0, axis + 67.2, -291, '02', 12, mark);
    return;
  }
  // Outer profiles are sealed under a shallow ring.
  const r = short ? 15 : rescue || auto ? 18 : optics ? 14 : 12;
  f.pipe(machined(0x545450), z + 17, -134, axis, r);
  f.pipe(dark, z + 3, z + (optics ? 123 : 68), axis, r + 4);
  f.pipe(black, z + 3, z + 13, axis, r + 5);
  f.pipe(machined(0x65665f), z, z + 4, axis, r + 3);
  f.recess([0, axis, z], 2, r + 2.8, edge, -1);
  f.pipe(oxide(0x494e4f), z + 48, z + 52, axis, r + 5.1);
  if (f.near) f.flute(axis, z + 7, z + 42, r + 4.53, 14, 2.83, black);
  if (rescue) {
    f.pipe(black, z + 111, -147, axis - 38, 16);
    f.pipe(dull, z + 102, z + 144, axis - 38, 18.6);
    f.slab(black, z + 124, z + 149, 42, axis - 19, 65, 6);
    f.piece('return', [0, axis - 37, -293], (g) => {
      g.panel(lacquer, [
        [-424, 18, -9, 34, 9],
        [-416, 28, -21, 37, 14],
        [-247, 29, -24, 36, 14],
        [-223, 22, -18, 35, 9],
      ]);
      if (g.near)
        for (let i = 0; i < 17; i++)
          g.slab(varnish(0x623821), -395 + i * 8, -391 + i * 8, 59.9, 6, 60.1, 12);
      for (const s of sides) g.rivet(28, 6, -240, 4.1, s);
    });
    f.slab(black, -200, -55, 42, 6, 41, 7);
    f.sight = high + 11;
    alignment(f, f.sight, z + 64, 9, orange);
    f.slab(black, z + 47, z + 78, 13, axis + 20, 25, 4);
    f.label(-1, w + 1.61, high - 21, -33, '07', 10);
  } else {
    const start = short ? -344 : optics ? -481 : auto ? -469 : -489;
    f.panel(trim, [
      [start, 21, 4, high - 8, 7],
      [start + 12, w + 2, -9, high, 11],
      [-190, w + 2, -9, high, 11],
      [-153, w, -4, high - 1, 9],
    ]);
    f.slab(black, start + 4, start + 21, 2 * w + 9, axis - 8, high + 8, 11);
    f.slab(dark, -196, -172, 2 * w + 9, axis - 7, high + 9, 11);
    for (const s of sides) {
      const rows = optics ? 1 : 2;
      for (let k = 0; k < rows; k++) {
        for (let i = 0; i < (short ? 4 : 9); i++) {
          const pos = start + 28 + i * (short ? 28 : 29),
            h = k === 0 ? high - 17 : high - 41;
          f.flank(black, s * (w + 2.21), 0.9, [
            [pos, h - 2],
            [pos + 4, h - 6],
            [pos + 16, h - 6],
            [pos + 21, h],
            [pos + 17, h + 5],
            [pos + 3, h + 5],
          ]);
          if (f.near) f.stripe(s, w + 3.19, h + 3.4, pos + 4, 1.16, 11, 0, patina);
        }
      }
      for (const k of [start + 13, -181]) f.rivet(w + 4, high - 34, k, 5.2, s, edge);
    }
    if (!optics) {
      f.slab(tire, start + 23, -176, w * 2 + 3, -4, 25, 6);
      if (f.near)
        for (let i = start + 35; i < -197; i += 12)
          f.slab(grip(0x41403d), i, i + 7, w * 2 + 7, -2, 34, 7);
    } else {
      f.slab(lacquer, start + 22, -156, 62, 4, 41, 13);
      for (const s of sides) f.label(s, 31.23, 2, -333, 'ASTRAL', 9.22);
    }
    comb(f, high + 4, start + 24, 34);
    if (optics) {
      scope(f, high + 46, -62, true);
      f.sight = high + 85;
    } else if (short) {
      f.slab(black, start + 21, start + 43, 18, high + 11, 12, 2);
      f.slab(black, 9, 29, 31, high + 11, 13, 2);
      alignment(f, high + 26, start + 32, 19);
      f.sight = high + 27;
    } else if (auto) {
      const c = high + 39;
      hoop(f, c, -62);
      f.lathe(
        oxide(0x45403c),
        [0, c, -62],
        2,
        [
          [-32, 26],
          [-29, 29],
          [24, 29],
          [29, 27],
          [29, 22],
          [25, 21],
          [-29, 21],
          [-32, 22],
        ],
        f.near ? 36 : 17,
        false,
        true,
      );
      if (f.near) f.flute(c, -43, -38, 29, 28, 2.9, grip(0x313234));
      f.block(black, [0, high + 16, start + 39], [14, 31, 13], 3);
      f.pipe(orange, start + 42, start + 46, high + 32, 3);
      f.sight = c;
    } else {
      hoop(f, high + 43, -29);
      f.sight = high + 44;
      f.block(black, [0, high + 19, start + 51], [14, 31, 13], 3);
      f.pipe(orange, start + 56, start + 59, high + 32, 3);
    }
  }
}

// Retired utility stations. Deliberately broad controls, striped vinyl,
// gauges and paired handles distinguish the gunner view from portable tools.
function dial(f: Shop, x: number, y: number, z: number, r: number) {
  f.pipe(black, z - 23, z, y, r, x);
  f.recess([x, y, z], 2, r, edge);
  f.pipe([0xc8c197, M.paper], z + 0.6, z + 1.3, y, r * 0.771, x);
  if (!f.near) return;
  const needle = (a: number, k: number, d = 0): V => [
    x + k * r * sin(a),
    y + k * r * cos(a),
    z + 1.49 + d,
  ];
  for (let i = 0; i < 13; i++) {
    const a = i * 0.344 - 2.08;
    f.tube(
      i > 9 ? oxide(0x9d2316) : black,
      [needle(a, i % 2 ? 0.54 : 0.46), needle(a, 0.68)],
      r * 0.028,
      5,
    );
  }
  f.tube(
    oxide(0x973122),
    [needle(PI - 0.651, 0.13, 0.7), needle(-0.651, 0.62, 0.7)],
    [r * 0.064, r * 0.028],
    6,
  );
  f.pipe(brass, z + 1, z + 3, y, r * 0.097, x);
  f.emboss(x, y - r * 0.32, z + 1.45, 'MB', r * 0.177, black);
}
function controller(f: Shop, x: number, y: number, z: number, w: number) {
  f.block(dark, [x, y, z], [w, 39, 19], 4);
  f.block(charcoal, [x, y, z + 9.72], [w - 9, 31, 4], 1.63);
  if (f.near) {
    for (let i = 0; i < 11; i++) {
      f.block(
        i < 8 ? mint : oxide(0x4e5150),
        [x + (i - 5) * 0.0717 * w, y + 6, z + 12.71],
        [0.042 * w, 8, 1.13],
        0.42,
      );
    }
    f.emboss(x, y - 6, z + 12.24, 'PORT  3', 6, mark);
  } else f.block(light(0x509277), [x - w * 0.12, y + 6, z + 12.7], [w * 0.522, 7, 1.12]);
}
export function station(f: Project) {
  const bay = f.id === 'splash',
    rotary = f.id === 'minigun',
    rack = f.id === 'rockets';
  const c = bay
    ? oxide(0x2c6d75)
    : rack
      ? oxide(0x575b45)
      : rotary
        ? oxide(0x524f49)
        : oxide(0x565344);
  const accent = bay ? oxide(0xd38a33) : oxide(0xa67b32);
  const w = rack ? 117 : 76;
  f.sight = 146;
  f.left = 121;
  const h = rack ? 71 : 58;
  f.panel(c, [
    [-314, w - 27, -7, 119, 21],
    [-275, w, -44, 127, 19],
    [-68, w, -41, 121, 17],
    [69, w - 9, -22, 116, 16],
    [93, w - 24, -11, 111, 14],
  ]);
  f.panel(black, [
    [82, w - 13, -17, 111, 17],
    [93, w - 12, -17, 111, 17],
    [114, w - 22, -7, 101, 16],
  ]);
  f.slab(dark, -244, 41, w * 2 + 6, 117, 26, 6);
  f.slab(black, -221, -39, w * 2 - 26, 132, 12, 3);
  if (f.near) {
    for (let i = 0; i < 17; i++) f.block(c, [0, 138, -210 + 9.643 * i], [w * 2 - 41, 8, 4.4], 1.6);
    f.stamp(0, 130.155, 1, 'MUNICIPAL', 10.23, mark);
    f.stamp(0, 130.185, 21, 'W A R D   9', 6.8, mark);
  }
  for (const s of sides) {
    f.slab(c, -208, -42, 41, 53, 111, 6, s * (w + 11));
    f.slab(dark, -189, -71, 9, 61, 64, 4, s * (w + 32));
    codeplate(f, s, w + 36.5, 69, -134, bay ? 'RESCUE' : 'BAY 076', 7);
    for (const k of [-187, -81]) f.rivet(w + 33, 16, k, 8.78, s, edge);
    if (f.near)
      for (let i = 0; i < 5; i++) {
        f.stripe(s, w + 36.7, 41, -179 + i * 18, 19, 11, 0.4, accent);
      }
    f.cable(
      black,
      [
        [s * 28, 29, 46],
        [s * 96, 14, 72],
        [s * 128, 12, 94],
        [s * 144, 14, 142],
        [s * 144, 17, 174],
      ],
      15,
    );
    f.lathe(
      tire,
      [s * 144, 0, 163],
      1,
      [
        [-6, 19],
        [9, 23],
        [21, 21],
        [92, 19],
        [96, 15],
        [101, 16],
        [109, 17],
      ],
      f.near ? 20 : 9,
    );
    f.lathe(
      oxide(0x8e3528),
      [s * 144, 0, 163],
      1,
      [
        [109, 12],
        [115, 12],
        [118, 9],
      ],
      f.near ? 20 : 9,
    );
    if (f.near)
      for (let i = 0; i < 10; i++) {
        const y = 23 + i * 7.38;
        f.lathe(
          grip(0x393634),
          [s * 144, y, 163],
          1,
          [
            [-3, 20],
            [-2, 22],
            [2, 22],
            [3, 20],
          ],
          16,
        );
      }
    f.cable(
      [0x37302a, M.rubber],
      [
        [s * 68, 53, -198],
        [s * (w + 49), -8, -171],
        [s * (w + 39), -66, -109],
        [s * 99, -67, -27],
        [s * 61, -28, 18],
      ],
      7,
    );
  }
  f.lathe(
    black,
    [0, 0, -119],
    1,
    [
      [-95, 59],
      [-74, 66],
      [-62, 86],
      [-48, 84],
      [-35, 63],
      [11, 66],
    ],
    f.near ? 28 : 12,
  );
  controller(f, 0, 31, 119, rack ? 78 : 92);
  dial(f, -26, 77, 117, 21);
  dial(f, 26, 77, 117, 21);
  if (rack) {
    const end = -582;
    f.panel(c, [
      [end + 31, 176, -51, 157, 24],
      [end + 54, 187, -58, 164, 24],
      [-193, 182, -54, 164, 19],
      [-161, 158, -38, 149, 19],
    ]);
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        const x = j * 111,
          y = 57 + s * 51;
        f.pipe(black, end, end + 82, y, 49, x);
        f.pipe(oxide(0x595a44), end + 12, end + 63, y, 51, x);
        f.recess([x, y, end], 2, 47, edge, -1);
        f.pipe(black, -225, -174, y, 46, x);
      }
      f.slab(black, end + 96, -213, 12, 62, 171, 4, s * 182);
      f.slab(c, end + 149, -290, 11, 52, 147, 3, s * 191);
      codeplate(f, s, 197, 48, -361, 'QUAY', 4);
      f.label(s, 197, 84, -356, '08', 34);
    }
    for (const z of [-486, -279]) f.block(dark, [0, 166, z], [338, 17, 23], 3.91);
    f.front = [0, 62, end - 7];
  } else if (rotary) {
    f.pipe(dark, -343, -276, h, 76, 0, 41);
    f.piece('rotor', [0, h, -437], (r) => {
      r.pipe(black, -639, -319, h, 19);
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6,
          x = 44 * sin(a),
          y = h + 44 * cos(a);
        r.pipe(machined(0x686965), -724, -336, y, 16, x);
        r.pipe(dark, -729, -693, y, 18, x);
        r.recess([x, y, -729], 2, 16, edge, -1);
      }
      for (const z of [-683, -506, -388]) {
        r.pipe(black, z, z + 37, h, 66, 0, 33);
        r.pipe(dull, z + 5, z + 29, h, 69, 0, 33);
        if (r.near) r.flute(h, z + 5, z + 29, 69, 21, 6, black);
      }
    });
    f.front = [0, h, -734];
  } else {
    const end = bay ? -562 : -717;
    f.pipe(black, end, -231, h, bay ? 36 : 29);
    f.pipe(c, end + 61, -247, h, 45);
    f.pipe(dull, end + 167, -251, h, 59);
    f.pipe(black, end + 147, end + 174, h, 64);
    f.pipe(accent, end + 54, end + 84, h, 52);
    f.pipe(dark, end, end + 32, h, 43);
    f.recess([0, h, end], 2, 38, bay ? brass : edge, -1);
    f.flute(h, end + 211, -288, 58, 18, 11, black);
    if (bay) {
      for (const s of sides)
        f.cable(
          [0x723022, M.rubber],
          [
            [0, 26, -398],
            [s * 68, 14, -377],
            [s * 118, -44, -323],
            [s * 145, -59, -219],
            [s * 121, -36, -112],
            [s * 99, 67, -119],
          ],
          14.6,
        );
    } else {
      f.slab(c, -572, -289, 61, 7, 57, 13);
      f.slab(dark, -519, -297, 37, 115, 37, 14);
      comb(f, 133, -508, -304, 29);
    }
    f.front = [0, h, end - 7];
  }
}
function suds(f: Project) {
  const c: Paint = [0x31696a, M.ceramic],
    cap: Paint = [0xb8903d, M.ceramic],
    foam: Paint = [0x678998, M.glass];
  handle(f, 2, grip(0x4e3632));
  f.front = [0, 41, -408];
  f.left = 177;
  f.sight = 119;
  f.pipe(c, -318, 37, 41, 49, 0, 32);
  f.pipe(black, -371, -241, 41, 41);
  f.pipe(cap, -396, -362, 41, 49);
  f.pipe(c, -408, -392, 41, 46);
  f.recess([0, 41, -408], 2, 44, brass, -1);
  f.pipe(foam, -236, -67, 41, 57);
  f.pipe(cap, -168, -155, 41, 59);
  for (const z of [-259, -69, 21]) f.pipe(dark, z, z + 23, 41, 54);
  f.oval(c, [0, 41, 24], [54, 54, 47], f.near ? 30 : 13, f.near ? 15 : 8);
  f.slab(black, -205, -109, 79, -13, 29, 7);
  f.slab(black, -214, 16, 39, 88, 17, 7);
  f.piece('cell', [0, 59, -108], (m) => {
    m.pipe(foam, -186, -67, 114, 26);
    for (const z of [-203, -72]) m.pipe(cap, z, z + 21, 114, 28);
    m.oval(foam, [0, 114, -57], [22, 22, 19], m.near ? 21 : 9, 10);
  });
  for (const s of sides) {
    f.cable(
      [0x573932, M.rubber],
      [
        [s * 12, 26, -31],
        [s * 51, 9, -48],
        [s * 46, 46, -210],
        [s * 43, 68, -313],
      ],
      5.6,
    );
    f.slab(c, -231, -78, 9, 29, 46, 4, s * 55.3);
    f.label(s, 60.08, 34, -153, 'SNOOZELAND', 10.6, mark);
    f.label(s, 60.07, 18, -153, 'MB   WATER   06', 5.8);
  }
  dial(f, 0, 41, 71, 29);
  f.sight = 154;
}
