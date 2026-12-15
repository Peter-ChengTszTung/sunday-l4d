// First-fit shelves in decreasing height order. The width of an entry
// (and hence its painted text resolution) is independent of sheet width.
// Keep three texels all around each insert for the edge of the plate.
interface Rect {
  pw: number;
  ph: number;
  px: number;
  py: number;
}
interface Row {
  x: number;
  y: number;
}
export function signAtlas(list: Rect[], maxTextureSize: number) {
  // All current maps fit at their original paint resolution within 4K.
  // Reduce together only on a smaller device or an unusually dense map.
  const limit = Math.min(4096, Math.max(2048, maxTextureSize || 4096));
  if (!list.length) return { width: 1, height: 1 };
  list.sort((a, b) => b.ph - a.ph || b.pw - a.pw);
  const tryWidth = (w: number, commit = false) => {
    const rows: Row[] = [];
    let h = 0,
      width = 0;
    for (const plate of list) {
      const dx = plate.pw + 6;
      if (dx > w) return;
      let row = rows.find((r) => r.x + dx <= w);
      if (!row) {
        row = { x: 0, y: h };
        rows.push(row);
        h += plate.ph + 6;
        if (h > limit) return;
      }
      if (commit) {
        plate.px = row.x + 3;
        plate.py = row.y + 3;
      }
      row.x += dx;
      width = Math.max(width, row.x);
    }
    return { width, height: h };
  };
  for (;;) {
    let best = Infinity,
      chosen = 0;
    for (let w = limit; w >= 64; w -= 128) {
      const shape = tryWidth(w);
      if (!shape) continue;
      const { width, height } = shape;
      const cost = width * height + Math.abs(width - height) * 16;
      if (cost < best) {
        best = cost;
        chosen = w;
      }
    }
    if (chosen) return tryWidth(chosen, true)!;
    let smaller = false;
    for (const plate of list) {
      const old = plate.pw + plate.ph;
      plate.pw = Math.max(1, Math.floor(plate.pw * 0.91));
      plate.ph = Math.max(1, Math.floor(plate.ph * 0.91));
      smaller ||= plate.pw + plate.ph < old;
    }
    if (!smaller) throw Error('Too many sign plates for one sheet');
  }
}
