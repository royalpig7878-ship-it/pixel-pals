// Grid path-finding for rooms with freely placed furniture (Phase 7, ADR-27). Pure functions.
// Furniture footprints are plain rectangles { x, y, w, h }; the walkable area is
// { x1, y1, x2, y2 }. Paths are found on a coarse grid (A*, 8 directions, no corner cutting)
// and then straightened, so pets walk in natural lines instead of along grid cells.

const CELL = 6;
const PAD = 2; // keep this far from furniture when there is room to

export const contains = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const inflate = (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 });

/** Does the segment a-b pass through rectangle r? (slab test) */
export function segmentHits(a, b, r) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, d, lo, hi] of [[a.x, dx, r.x, r.x + r.w], [a.y, dy, r.y, r.y + r.h]]) {
    if (Math.abs(d) < 1e-9) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    let u = (lo - p) / d, v = (hi - p) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 >= t1) return false;
  }
  return true;
}

export function createGrid(walkable, rects) {
  const cols = Math.max(1, Math.floor((walkable.x2 - walkable.x1) / CELL) + 1);
  const rows = Math.max(1, Math.floor((walkable.y2 - walkable.y1) / CELL) + 1);
  const padded = rects.map((r) => inflate(r, PAD));
  const point = (i) => ({ x: walkable.x1 + (i % cols) * CELL, y: walkable.y1 + Math.floor(i / cols) * CELL });
  const free = new Uint8Array(cols * rows);
  for (let i = 0; i < free.length; i++) {
    const p = point(i);
    free[i] = padded.some((r) => contains(r, p.x, p.y)) ? 0 : 1;
  }
  return { cols, rows, free, point, walkable, rects };
}

/** Index of the free cell closest to a point (-1 if the room is completely full). */
export function nearestCell(grid, x, y) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < grid.free.length; i++) {
    if (!grid.free[i]) continue;
    const p = grid.point(i);
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function neighbours(grid, i) {
  const { cols, rows, free } = grid;
  const cx = i % cols, cy = Math.floor(i / cols);
  const open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && free[y * cols + x] === 1;
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    if (!open(cx + dx, cy + dy)) continue;
    if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue; // no squeezing past corners
    out.push([(cy + dy) * cols + cx + dx, dx && dy ? Math.SQRT2 : 1]);
  }
  return out;
}

/** Every cell that can be walked to from a point, as a Set of cell indices. */
export function reachableFrom(grid, x, y) {
  const start = nearestCell(grid, x, y);
  const seen = new Set();
  if (start < 0) return seen;
  seen.add(start);
  const queue = [start];
  while (queue.length) for (const [n] of neighbours(grid, queue.pop())) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  return seen;
}

const clear = (grid, a, b) => !grid.rects.some((r) => segmentHits(a, b, r));

/**
 * Waypoints from one point to another (the start is not included). When the goal cannot be
 * reached the path leads to the closest place that can.
 */
export function findPath(grid, from, to) {
  if (clear(grid, from, to)) return [{ x: to.x, y: to.y }];
  const start = nearestCell(grid, from.x, from.y);
  let goal = nearestCell(grid, to.x, to.y);
  if (start < 0 || goal < 0) return [{ x: from.x, y: from.y }];
  const g = new Map([[start, 0]]);
  const came = new Map();
  const goalP = grid.point(goal);
  const h = (i) => { const p = grid.point(i); return Math.hypot(p.x - goalP.x, p.y - goalP.y) / CELL; };
  const open = new Map([[start, h(start)]]);
  const closed = new Set();
  let closest = start;
  let found = false;
  while (open.size) {
    let cur = -1, f = Infinity;
    for (const [i, v] of open) if (v < f) { f = v; cur = i; }
    open.delete(cur);
    if (cur === goal) { found = true; break; }
    closed.add(cur);
    if (h(cur) < h(closest)) closest = cur;
    for (const [n, cost] of neighbours(grid, cur)) {
      if (closed.has(n)) continue;
      const v = g.get(cur) + cost;
      if (v >= (g.get(n) ?? Infinity)) continue;
      g.set(n, v);
      came.set(n, cur);
      open.set(n, v + h(n));
    }
  }
  if (!found) goal = closest;
  const cells = [];
  for (let i = goal; i !== undefined; i = came.get(i)) cells.unshift(grid.point(i));
  const last = cells[cells.length - 1];
  // finish on the exact point when nothing is in between
  if (found && clear(grid, last, to)) cells.push({ x: to.x, y: to.y });
  // straighten: keep walking to the furthest waypoint in plain sight
  const path = [];
  let at = { x: from.x, y: from.y };
  for (let i = 0; i < cells.length;) {
    let j = cells.length - 1;
    while (j > i && !clear(grid, at, cells[j])) j--;
    path.push(cells[j]);
    at = cells[j];
    i = j + 1;
  }
  return path;
}
