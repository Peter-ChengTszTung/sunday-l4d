// Metres, relative to the pedestrian deck. Points at ground level are
// existing lamp standards. No new posts in collision or navigation space.
export type Eye = [x: number, z: number];
export interface Hanging {
  x: number;
  z: number;
  yaw: number;
}
export function fete(ch: string) {
  const board = ch === 'ch6a';
  if (!board && ch !== 'ch6b') return;
  const runs: Eye[][] = [];
  const mounts = new Map<number, Hanging>();
  // Coordinates in the plan are tenth metres so fractional lamp
  // positions on Main Street join exactly.
  const key = (x: number, z: number) => Math.round(x * 10) * 10000 + Math.round(z * 10);
  function line(yaw: number, ...posts: Eye[]) {
    for (const [x, z] of posts) {
      const k = key(x, z);
      if (!mounts.has(k)) mounts.set(k, { x, z, yaw });
    }
    if (posts.length > 1) runs.push(posts);
  }
  const { PI } = Math;
  if (board) {
    // Windward edge. The shops and arcade ladders opposite stay clear.
    const west = Array.from({ length: 11 }, (_, i): Eye => [40 + i * 20, 60]);
    line(1.17, ...west, [260, 44], [284, 58], [304, 58]);
    line(-PI / 2, [284, 30], [304, 30]);
    line(0, [284, 30], [260, 44]);
    line(0, [284, 58], [304, 30], [328, 42]);
    line(0.134, [284, 58], [280, 76], [308, 92], [280, 108], [308, 124]);
    line(0.21, [280, 140]);
    line(PI / 2, [404, 58], [424, 60], [456, 60], [484, 60], [508, 60]);
  } else {
    for (let x = 36; x < 268; x += 32) {
      line(PI / 2, [x, 158.4]);
      line(-PI / 2, [x + 8, 187.6]);
    }
    // Leave the NE quarter empty for the mezzanine bandstand.
    line(0, [304, 150], [282, 150], [282, 174], [282, 196], [304, 196], [326, 196], [326, 174]);
    line(-PI / 2, [282, 174], [304, 196], [326, 174]);
    line(1.03, [368, 120], [408, 120]);
    line(0, [460, 96], [488, 96]);
    line(PI, [460, 136], [474, 146], [488, 136]);
    line(-PI / 2, [460, 116]);
    line(PI / 2, [488, 116]);
    for (const x of [560, 592, 624, 656, 684]) {
      line(PI / 2, [x, 304]);
      line(-PI / 2, [x, 338]);
    }
    // Parade grounds. Keep the sheep, fence and upper sight lines clear.
    line(
      0,
      [592, 156],
      [616, 152],
      [640, 156],
      [648, 182],
      [640, 206],
      [592, 206],
      [584, 182],
      [592, 156],
    );
  }
  return { runs, mounts, key, board };
}
