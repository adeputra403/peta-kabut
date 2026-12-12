// Maze generation and route solving.
// A maze is a grid of cells; each cell knows which of its 4 walls stand.
// Generation: recursive backtracker (perfect maze, exactly one route between
// any two cells). A few extra walls are knocked down on later levels to add
// loops, so route choice matters. BFS gives the optimal route (the par) and
// places the key, door and oil flasks on real branches.
import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function generateMaze(cols, rows, seed, loops) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, 0)];
  at(0, 0).seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, nx: cur.x + d.dx, ny: cur.y + d.dy }))
      .filter(({ nx, ny }) => nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, nx, ny } = options[Math.floor(rng() * options.length)];
    cur[d.wall] = false;
    at(nx, ny)[d.opp] = false;
    at(nx, ny).seen = true;
    stack.push(at(nx, ny));
  }
  // Knock down a few standing interior walls to create loops (route choice).
  let knocked = 0;
  let guard = 0;
  while (knocked < loops && guard++ < loops * 40) {
    const c = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * 4)];
    const nx = c.x + d.dx, ny = c.y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (!c[d.wall]) continue;
    c[d.wall] = false;
    at(nx, ny)[d.opp] = false;
    knocked++;
  }
  for (const c of cells) delete c.seen;
  return { cols, rows, cells, at };
}

// Breadth-first route from (sx,sy) to (tx,ty). `blocked` is an optional
// Set of "x,y" cells treated as impassable (the locked door before its key).
export function solveRoute(maze, sx, sy, tx, ty, blocked) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map();
  const queue = [{ x: sx, y: sy }];
  prev.set(key(sx, sy), null);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    const cell = maze.at(cur.x, cur.y);
    for (const d of DIRS) {
      if (cell[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const route = [];
  let cur = { x: tx, y: ty };
  while (cur) { route.push(cur); cur = prev.get(key(cur.x, cur.y)); }
  return route.reverse();
}

// Distances from a cell to everywhere (for placing items on far branches).
export function distancesFrom(maze, sx, sy, blocked) {
  const dist = new Map();
  const queue = [{ x: sx, y: sy, d: 0 }];
  dist.set(sy * maze.cols + sx, 0);
  while (queue.length) {
    const cur = queue.shift();
    const cell = maze.at(cur.x, cur.y);
    for (const d of DIRS) {
      if (cell[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      const k = ny * maze.cols + nx;
      if (dist.has(k)) continue;
      dist.set(k, cur.d + 1);
      queue.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return dist;
}

// Build one level: maze + exit + optional key/door + oil flasks + par.
export function buildLevel(def) {
  const maze = generateMaze(def.cols, def.rows, def.seed, def.loops);
  const start = { x: 0, y: def.rows - 1 };
  const exit = { x: def.cols - 1, y: 0 };
  const route = solveRoute(maze, start.x, start.y, exit.x, exit.y, null);

  let door = null;
  let keyItem = null;
  if (def.door) {
    // Door sits on the solution route, about 60% along it.
    const doorCell = route[Math.floor(route.length * 0.6)];
    door = { x: doorCell.x, y: doorCell.y, open: false };
    // Key: farthest reachable cell that is NOT past the door.
    const blocked = new Set([door.x + ',' + door.y]);
    const dist = distancesFrom(maze, start.x, start.y, blocked);
    const routeSet = new Set(route.map((c) => c.x + ',' + c.y));
    let best = null;
    for (const [k, d] of dist) {
      const x = k % def.cols, y = Math.floor(k / def.cols);
      if (routeSet.has(x + ',' + y)) continue;
      if (!best || d > best.d) best = { x, y, d };
    }
    if (best) keyItem = { x: best.x, y: best.y, taken: false };
  }

  // Oil flasks on branches off the route, spread out.
  const rng = makeRng(def.seed * 7 + 13);
  const routeSet = new Set(route.map((c) => c.x + ',' + c.y));
  const branchCells = [];
  for (const c of maze.cells) {
    if (routeSet.has(c.x + ',' + c.y)) continue;
    if (keyItem && c.x === keyItem.x && c.y === keyItem.y) continue;
    branchCells.push(c);
  }
  shuffle(rng, branchCells);
  const flasks = branchCells.slice(0, def.flasks).map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Par = the full required route: with a locked door that means start ->
  // key -> door -> exit, so the step target and the oil budget stay honest.
  let par = route.length - 1;
  if (door && keyItem) {
    const blocked = new Set([door.x + ',' + door.y]);
    const toKey = solveRoute(maze, start.x, start.y, keyItem.x, keyItem.y, blocked);
    const toExit = solveRoute(maze, keyItem.x, keyItem.y, exit.x, exit.y, null);
    if (toKey && toExit) par = (toKey.length - 1) + (toExit.length - 1);
  }
  const oilMax = Math.round(par * def.oilFactor) + 30;
  return { maze, start, exit, route, par, door, keyItem, flasks, oilMax, def };
}
