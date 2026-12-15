// Real and look-alike side doors both use these parametric assemblies.
// Inputs are limited to the shared style, height and span of the opening.
import { Construction, timber, glass } from '../blueprints/surfaces';
import { brushed, nickel, pitch } from '../blueprints/joinery';
import { M, tint, type Paint } from './forge';
import { ink, brass, iron, chalk, sides } from './supply';
import { oxide } from './workshop';
import { chevrons } from './closures';
import { jambWidth, slabHeight, type DoorStyle } from '../side-role';
export { jambWidth, slabHeight } from '../side-role';
const { min, ceil } = Math;
const dye = (c: number): Paint => [c, M.dye];
function casing(
  f: Construction,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  t: number,
  s: number,
  thick = 0.014,
) {
  for (const a of sides) {
    f.block(c, [x + a * (w - t) * 0.5, y, z * s], [t, h, thick], f.near ? 0.004 : 0);
    f.block(
      c,
      [x, y + a * (h - t) * 0.5, (z + 0.0005) * s],
      [w - t * 2, t, thick],
      f.near ? 0.003 : 0,
    );
  }
}
export function sideFrame(
  st: DoorStyle,
  w: number,
  h: number,
  dh: number,
  capped: boolean,
  near: boolean,
) {
  const f = new Construction(near, {}),
    r = w * 0.5;
  const steel = dye(st.frame),
    trim = oxide(st.plate);
  const shape = st.shape;
  const middle = dh + (h - dh) * 0.5;
  for (const s of sides) {
    const x = s * (r - jambWidth * 0.5);
    f.block(steel, [x, h * 0.5, 0.083], [jambWidth, h, 0.221], 0.014);
    f.block(pitch, [s * (r - 0.155), dh * 0.5, 0.146], [0.031, dh, 0.123], 0.007);
    f.block(brushed, [x, dh * 0.5, 0.2], [0.111, dh - 0.04, 0.021], 0.007);
    f.block(steel, [x, dh * 0.5, 0.209], [0.086, dh - 0.048, 0.017], 0.006);
    f.block(trim, [x, 0.208, 0.114], [0.174, 0.416, 0.263], 0.009);
    f.block(pitch, [x, 0.052, 0.119], [0.178, 0.079, 0.271], 0.009);
    if (near) {
      for (let yy = 0.171; yy < dh; yy += 0.659)
        f.pin(iron, x, yy, yy < 0.416 ? 0.246 : 0.219, 0.013);
      f.block(brushed, [x, dh - 0.173, 0.232], [0.053, 0.204, 0.022], 0.006);
    }
  }
  const cross = w - jambWidth * 2;
  f.block(steel, [0, middle, 0.081], [cross + 0.016, h - dh, 0.213], 0.012);
  f.block(pitch, [0, dh + 0.035, 0.146], [cross + 0.018, 0.069, 0.171], 0.005);
  f.block(trim, [0, dh + 0.097, 0.209], [w - 0.108, 0.025, 0.057], 0.005);
  if (capped) f.block(brushed, [0, h - 0.048, 0.105], [w + 0.071, 0.093, 0.33], 0.006);
  if (w > 1.63 && h - dh > 0.491) {
    const y = middle + 0.02,
      bh = h - dh - 0.279,
      bw = min(cross - 0.227, 3.36);
    if (shape === 'service') {
      f.block(pitch, [0, y, 0.197], [bw, bh, 0.039], 0.009);
      f.vents(0, y, 0.218, bw - 0.064, bh - 0.041, ceil(bh / 0.071), oxide(tint(st.plate, 0.763)));
      for (let i = -1; i <= 1; i++)
        f.block(steel, [i * 0.301 * bw, y, 0.244], [0.036, bh, 0.048], 0.005);
    } else if (shape === 'school') {
      f.block(glass(0x333c3d), [0, y, 0.196], [bw, bh, 0.025], 0.011);
      casing(f, dye(st.cream), 0, y, 0.209, bw, bh, 0.045, 1, 0.045);
      for (const s of sides)
        f.block(dye(st.cream), [(s * bw) / 6, y, 0.212], [0.038, bh, 0.051], 0.004);
    } else {
      const bg = shape === 'ward' ? dye(0x275550) : pitch;
      const width = min(bw, 1.93);
      const ph = min(0.46, bh);
      f.block(iron, [0, y, 0.201], [width + 0.047, ph + 0.04, 0.049], 0.013);
      f.block(bg, [0, y, 0.226], [width, ph, 0.008], 0.003);
      if (shape === 'freight')
        chevrons(f, 0, y - ph * 0.281, 0.234, width - 0.061, ph * 0.208, 0.092);
      else f.cross(chalk, -width * 0.378, y, 0.237, ph * 0.519);
      const size = min(0.173, width * 0.1, ph * 0.437);
      f.print(
        chalk,
        shape === 'ward' ? 'WARD' : 'LOADING',
        shape === 'ward' ? 0.063 : 0,
        y + (shape === 'ward' ? 0 : ph * 0.108),
        0.235,
        size,
      );
    }
  }
  return f.g;
}
/** Closed geometry remains opaque behind the obscured inspection panes. */
export function sideSlab(st: DoorStyle, w: number, h: number, near: boolean) {
  const f = new Construction(near, {});
  const r = w * 0.5;
  const u = h / slabHeight;
  const paint = dye(st.leaf),
    trim = dye(st.trim),
    plate = oxide(st.plate);
  const wood = st.shape === 'school',
    ward = st.shape === 'ward',
    freight = st.shape === 'freight';
  const body = wood ? timber(st.leaf) : paint;
  f.block(body, [-0.008, h * 0.5, 0], [w - 0.006, h, 0.062], 0.006);
  f.block(pitch, [r - 0.015, h * 0.5, 0], [0.031, h - 0.005, 0.073], 0.005);
  f.block(plate, [-r + 0.024, h * 0.5, 0], [0.042, h - 0.024, 0.066], 0.006);
  const glassW = wood ? w - 0.286 : ward ? 0.277 : freight ? 0.57 : 0.392;
  const glassH = (wood ? 0.983 : ward ? 1.226 : freight ? 0.451 : 0.713) * u;
  const x = wood || freight ? 0 : r - 0.221 - glassW * 0.5;
  const y = (wood ? 2.323 : ward ? 1.96 : freight ? 1.923 : 1.91) * u;
  for (const s of sides) {
    const kick = (ward ? 0.579 : wood ? 0.249 : 0.338) * u;
    f.block(
      wood ? brass : plate,
      [0, 0.046 + kick * 0.5, 0.036 * s],
      [w - 0.14, kick, 0.01],
      0.003,
    );
    if (near)
      for (const a of sides)
        for (const b of sides)
          f.pin(
            iron,
            a * (r - 0.105),
            0.046 + kick * 0.5 + b * (kick * 0.5 - 0.029),
            0.043 * s,
            0.009,
          );
    if (freight)
      chevrons(f, 0, 0.378 * u, 0.048 * s, w - 0.184, 0.146 * u, 0.132, dye(st.accent), pitch, s);
    if (wood || st.shape === 'service') {
      const bw = w - 0.332,
        bh = 0.689 * u,
        cy = 0.914 * u;
      f.block(trim, [0, cy, 0.038 * s], [bw, bh, 0.013], 0.006);
      f.block(dye(tint(st.leaf, 0.88)), [0, cy, 0.046 * s], [bw - 0.105, bh - 0.102, 0.014], 0.006);
      casing(f, trim, 0, cy, 0.051, bw - 0.046, bh - 0.049, 0.041, s);
    }
    if (ward || freight)
      for (let i = 0; i < (freight ? 3 : 1); i++) {
        const arch = (0.817 + i * 0.228) * u;
        f.block(pitch, [0, arch, 0.042 * s], [w - 0.15, 0.163 * u, 0.029], 0.009);
        f.block(
          freight ? trim : dye(st.accent),
          [0, arch, 0.059 * s],
          [w - 0.184, 0.114 * u, 0.021],
          0.009,
        );
        if (near) for (const a of sides) f.pin(nickel, a * (r - 0.14), arch, 0.071 * s, 0.013);
      }
    f.block(pitch, [x, y, 0.041 * s], [glassW + 0.051, glassH + 0.051, 0.021], 0.009);
    f.block(glass(st.pane), [x, y, 0.053 * s], [glassW, glassH, 0.013], 0.004);
    casing(f, wood ? dye(st.cream) : plate, x, y, 0.066, glassW + 0.039, glassH + 0.041, 0.044, s);
    if (near && !ward) {
      const m = wood ? 2 : 5,
        ny = wood ? 2 : 6;
      const material = wood ? dye(st.cream) : brushed;
      const t = wood ? 0.038 : 0.0041;
      for (let i = 1; i < m; i++)
        f.block(material, [x + glassW * (i / m - 0.5), y, 0.063 * s], [t, glassH - 0.04, 0.005]);
      for (let i = 1; i < ny; i++)
        f.block(material, [x, y + glassH * (i / ny - 0.5), 0.065 * s], [glassW - 0.039, t, 0.005]);
    }
    if (near) {
      const labelX = Math.max(-r + 0.279, wood || freight ? -0.171 : r - glassW - 0.498);
      const labelY = (wood ? 1.496 : freight ? 2.46 : 2.184) * u;
      f.block(plate, [labelX, labelY, 0.043 * s], [0.436, 0.167 * u, 0.015], 0.007);
      f.print(
        ink,
        ward ? 'QUIET' : wood ? 'PUSH' : freight ? 'STORE' : 'STAFF',
        labelX,
        labelY,
        s * 0.051,
        0.059 * u,
        false,
        s,
      );
      if (w > 1.32 && s === 1) f.serial(-r + 0.231, 0.19 * u, 0.043);
    }
    const ax = r - 0.138,
      ay = 1.261 * u;
    f.block(pitch, [ax, ay, 0.044 * s], [0.098, 0.407 * u, 0.018], 0.006);
    f.block(plate, [ax, ay, 0.054 * s], [0.087, 0.389 * u, 0.013], 0.005);
    if (freight || ward) {
      f.tube(
        nickel,
        [
          [ax, ay - 0.149 * u, s * 0.05],
          [ax, ay - 0.139 * u, s * 0.079],
          [ax, ay + 0.139 * u, s * 0.079],
          [ax, ay + 0.149 * u, s * 0.05],
        ],
        0.014,
        8,
      );
    } else {
      f.tube(
        brushed,
        [
          [ax, ay, 0.049 * s],
          [ax, ay, 0.08 * s],
          [ax - 0.037, ay, 0.083 * s],
          [ax - 0.194, ay, 0.079 * s],
          [ax - 0.213, ay, 0.062 * s],
        ],
        0.013,
        8,
      );
    }
    f.pin(brass, ax, ay - 0.09 * u, 0.065 * s, 0.018);
    if (near)
      for (const yy of [0.21, 0.514, 0.848]) {
        f.block(iron, [-r + 0.064, yy * h, 0.04 * s], [0.11, 0.167 * u, 0.017], 0.004);
        f.lathe(
          brushed,
          [-r + 0.034, yy * h, 0.054 * s],
          1,
          [
            [-0.088 * u, 0.018],
            [0.088 * u, 0.018],
          ],
          7,
        );
        for (const a of sides) f.pin(nickel, -r + 0.094, yy * h + 0.057 * a * u, 0.051 * s, 0.009);
      }
  }
  return f.g;
}
