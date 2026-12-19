// Rules of the sleigh-packing sliding puzzle, shared by the game and the level generator.
// A level is a W x H grid with posts (blocked cells), a cargo zone, and presents of
// different sizes. A present slides in a straight line until it bumps a wall, a post
// or another present. The level is solved when every present sits inside the zone.

export const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** Build a fast occupancy grid: -1 free, -2 post, otherwise the piece index. */
export function occupancy(level, pieces) {
  const { W, H, posts } = level;
  const g = new Int8Array(W * H).fill(-1);
  for (const [x, y] of posts) g[y * W + x] = -2;
  pieces.forEach((p, i) => {
    for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) g[(p.y + dy) * W + p.x + dx] = i;
  });
  return g;
}

/** How far piece i can slide in direction [dx, dy] (0 means it cannot move). */
export function slideDistance(level, pieces, i, [dx, dy], occ = occupancy(level, pieces)) {
  const { W, H } = level, p = pieces[i];
  let n = 0;
  for (;;) {
    const nx = p.x + dx * (n + 1), ny = p.y + dy * (n + 1);
    if (nx < 0 || ny < 0 || nx + p.w > W || ny + p.h > H) return n;
    for (let yy = ny; yy < ny + p.h; yy++) for (let xx = nx; xx < nx + p.w; xx++) {
      const c = occ[yy * W + xx];
      if (c !== -1 && c !== i) return n;
    }
    n++;
  }
}

export function inZone(level, p) {
  const z = level.zone;
  return p.x >= z.x && p.y >= z.y && p.x + p.w <= z.x + z.w && p.y + p.h <= z.y + z.h;
}

export const solved = (level, pieces) => pieces.every((p) => inZone(level, p));

const key = (pieces) => pieces.map((p) => p.x + ',' + p.y).join(';');

/** Breadth-first search for the fewest moves. Returns the move list or null. */
export function solve(level, start = level.pieces, maxStates = 400000) {
  const first = start.map((p) => ({ ...p }));
  if (solved(level, first)) return [];
  const seen = new Map([[key(first), null]]);
  let frontier = [first];
  while (frontier.length && seen.size < maxStates) {
    const next = [];
    for (const s of frontier) {
      const occ = occupancy(level, s);
      for (let i = 0; i < s.length; i++) {
        for (const [name, d] of Object.entries(DIRS)) {
          const n = slideDistance(level, s, i, d, occ);
          if (!n) continue;
          const t = s.map((p) => ({ ...p }));
          t[i].x += d[0] * n;
          t[i].y += d[1] * n;
          const k = key(t);
          if (seen.has(k)) continue;
          seen.set(k, { from: key(s), move: [i, name] });
          if (solved(level, t)) {
            const moves = [];
            let cur = k;
            while (seen.get(cur)) { moves.unshift(seen.get(cur).move); cur = seen.get(cur).from; }
            return moves;
          }
          next.push(t);
        }
      }
    }
    frontier = next;
  }
  return null;
}
