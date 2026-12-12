// Underside of the open operator platform. All heights measured down
// from the roof lining. The mast, rails and ladder follow the map shell.
import { Forge, M, type Paint, tau } from './forge';

export function platformRoof(w: number, d: number) {
  const f = new Forge();
  const galvanized: Paint = [0x9a9c90, M.trim],
    zinc: Paint = [0xb0aca1, M.alloy],
    safety: Paint = [0xd69535, M.enamel],
    casing: Paint = [0x454b45, M.enamel],
    gasket: Paint = [0x302a26, M.rubber];
  const x = w * 0.5 - 0.062,
    z = d * 0.5 - 0.062;
  f.block([0xa1a295, M.enamel], [0, -0.018, 0], [w + 0.18, 0.039, d + 0.18], 0.012);
  const n = Math.round(d / 0.55);
  for (let i = 1; i < n; i++) {
    const at = d * (i / n - 0.5);
    f.block(galvanized, [0, -0.049, at], [w, 0.031, 0.051], 0.006);
  }
  for (let side of [-1, 1]) {
    const a = x * side,
      b = z * side;
    for (const q of [1, 0.315]) {
      const rail = a * q;
      f.block(casing, [rail, -0.087, 0], [0.101, 0.133, d + 0.126], 0.01);
      f.block(q === 1 ? safety : galvanized, [rail, -0.152, 0], [0.158, 0.021, d + 0.126], 0.005);
    }
    f.block(casing, [0, -0.083, b], [w, 0.096, 0.129], 0.014);
    f.block(safety, [0, -0.138, b], [w, 0.023, 0.154], 0.006);
    for (let other of [-1, 1]) {
      const post = z * other;
      f.block(safety, [a, -0.211, post], [0.181, 0.152, 0.191], 0.015);
      f.block(casing, [a, -2.253, post], [0.171, 0.272, 0.171], 0.016);
      f.block(galvanized, [a, -2.351, post], [0.303, 0.061, 0.297], 0.01);
      for (let r of [-1, 1])
        f.lathe(
          zinc,
          [a + r * 0.107, -2.298, post - other * 0.105],
          1,
          [
            [-0.03, 0.023],
            [0, 0.023],
          ],
          6,
        );
      // A pressed gusset at the column head.
      f.tube(
        safety,
        [
          [a, -0.527, post],
          [a * 0.834, -0.123, post],
        ],
        0.053,
        6,
      );
      f.tube(
        safety,
        [
          [a, -0.537, post],
          [a, -0.137, post * 0.839],
        ],
        0.053,
        6,
      );
      const stripX = a * 0.64;
      f.block(casing, [stripX, -0.082, post * 0.648], [1.172, 0.078, 0.226], 0.021);
      f.block([0xe3dac1, M.lamp], [stripX, -0.132, post * 0.648], [1.04, 0.055, 0.153], 0.022);
      for (const pos of [-0.431, -0.23, 0, 0.23, 0.431]) {
        f.block(galvanized, [stripX + pos, -0.158, post * 0.648], [0.014, 0.015, 0.165], 0.005);
      }
      f.tube(
        gasket,
        [
          [stripX, -0.096, post * 0.62],
          [stripX, -0.111, post * 0.45],
          [a * 0.49, -0.099, post * 0.39],
          [a * 0.35, -0.087, post * 0.39],
        ],
        0.013,
        6,
        false,
      );
    }
    // The flexible feed leaving the rotary gland.
    for (let i = 0; i < 3; i++) {
      const offset = 0.191 * side + i * 0.053;
      f.tube(
        gasket,
        [
          [0.38 * side, -0.129, offset],
          [0.38 * side, -0.173, offset],
          [0.594 * side, -0.179, offset],
          [0.846 * side, -0.217, offset + 0.127 * side],
          [1.15 * side, -0.197, offset + 0.144 * side],
          [1.542 * side, -0.083, offset + 0.144 * side],
          [a - 0.084 * side, -0.084, offset + 0.144 * side],
        ],
        0.019,
        7,
        false,
      );
    }
  }
  f.lathe(
    casing,
    [0, 0, 0],
    1,
    [
      [-0.238, 0.237],
      [-0.213, 0.334],
      [-0.132, 0.354],
      [-0.118, 0.64],
      [-0.047, 0.667],
      [-0.018, 0.669],
    ],
    32,
  );
  f.lathe(
    galvanized,
    [0, 0, 0],
    1,
    [
      [-0.155, 0.635],
      [-0.105, 0.694],
      [-0.072, 0.693],
    ],
    32,
  );
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14;
    f.lathe(
      zinc,
      [0.558 * Math.sin(a), -0.155, 0.558 * Math.cos(a)],
      1,
      [
        [-0.034, 0.031],
        [0.003, 0.031],
      ],
      6,
    );
  }
  return f.g;
}
