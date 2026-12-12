// Peta Kabut — a lantern keeper charts 12 foggy mazes.
// Core loop: walk the maze, the minimap fills in as you go, wrong turns burn
// double lantern oil, keys open doors that change the route, chalk marks and
// a compass (paid in oil) help you plan. Every run is timed and step-counted
// against the optimal par route.
import { buildLevel, solveRoute, DIRS } from './maze.js';
import {
  W, H, drawBoard, drawMinimap, drawHud, drawControls,
  drawWinOverlay, drawDeadOverlay, drawMenu, boardOrigin,
} from './render.js';
import { applyShot } from './shots.js';

// 12 levels in 3 size tiers; difficulty rises by size, loops (route choice),
// locked doors, and a tighter oil budget.
const LEVELS = [
  { cols: 15, rows: 11, seed: 101, loops: 0, door: false, flasks: 1, oilFactor: 2.2 },
  { cols: 15, rows: 11, seed: 202, loops: 1, door: false, flasks: 1, oilFactor: 2.0 },
  { cols: 15, rows: 11, seed: 303, loops: 2, door: false, flasks: 2, oilFactor: 1.9 },
  { cols: 15, rows: 11, seed: 404, loops: 2, door: true, flasks: 2, oilFactor: 1.9 },
  { cols: 21, rows: 15, seed: 505, loops: 3, door: true, flasks: 2, oilFactor: 1.8 },
  { cols: 21, rows: 15, seed: 606, loops: 4, door: true, flasks: 2, oilFactor: 1.7 },
  { cols: 21, rows: 15, seed: 707, loops: 5, door: true, flasks: 3, oilFactor: 1.7 },
  { cols: 21, rows: 15, seed: 808, loops: 6, door: true, flasks: 3, oilFactor: 1.6 },
  { cols: 27, rows: 19, seed: 909, loops: 7, door: true, flasks: 3, oilFactor: 1.6 },
  { cols: 27, rows: 19, seed: 1010, loops: 8, door: true, flasks: 3, oilFactor: 1.5 },
  { cols: 27, rows: 19, seed: 1111, loops: 9, door: true, flasks: 4, oilFactor: 1.5 },
  { cols: 27, rows: 19, seed: 1212, loops: 10, door: true, flasks: 4, oilFactor: 1.4 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const game = {
  state: 'menu', // menu | playing | win | dead
  levelIdx: 0,
  level: null,
  player: { x: 0, y: 0 },
  visited: new Set(),
  trail: [],
  chalk: new Set(),
  steps: 0,
  seconds: 0,
  oil: 0,
  oilMax: 0,
  hasKey: false,
  hintUntil: 0,
  hintDir: null,
  completed: new Set(),
  stars: {},
  startedAt: 0,
};

function loadLevel(idx) {
  game.levelIdx = idx;
  game.level = buildLevel(LEVELS[idx]);
  game.player = { ...game.level.start };
  game.visited = new Set([game.player.x + ',' + game.player.y]);
  game.trail = [{ ...game.player }];
  game.chalk = new Set();
  game.steps = 0;
  game.seconds = 0;
  game.oilMax = game.level.oilMax;
  game.oil = game.oilMax;
  game.hasKey = false;
  game.hintDir = null;
  game.startedAt = performance.now();
  game.state = 'playing';
}

function tryMove(dx, dy) {
  if (game.state !== 'playing') return;
  const { maze, door, keyItem, flasks, exit } = game.level;
  const cell = maze.at(game.player.x, game.player.y);
  const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
  if (!dir || cell[dir.wall]) return;
  const nx = game.player.x + dx, ny = game.player.y + dy;
  // Locked door blocks until the key is carried in.
  if (door && !door.open && nx === door.x && ny === door.y) {
    if (!game.hasKey) return;
    door.open = true;
    game.hasKey = false;
  }
  const revisiting = game.visited.has(nx + ',' + ny);
  game.player = { x: nx, y: ny };
  game.steps++;
  // Wrong turns cost: stepping back onto charted ground burns double oil.
  game.oil -= revisiting ? 2 : 1;
  game.visited.add(nx + ',' + ny);
  game.trail.push({ x: nx, y: ny });
  if (game.trail.length > 400) game.trail.shift();

  if (keyItem && !keyItem.taken && nx === keyItem.x && ny === keyItem.y) {
    keyItem.taken = true;
    game.hasKey = true;
  }
  for (const f of flasks) {
    if (!f.taken && nx === f.x && ny === f.y) {
      f.taken = true;
      game.oil = Math.min(game.oilMax, game.oil + 25);
    }
  }
  if (nx === exit.x && ny === exit.y) {
    const stars = game.steps <= game.level.par ? 3 : game.steps <= Math.round(game.level.par * 1.5) ? 2 : 1;
    game.completed.add(game.levelIdx);
    game.stars[game.levelIdx] = Math.max(game.stars[game.levelIdx] || 0, stars);
    game.state = 'win';
    return;
  }
  if (game.oil <= 0) {
    game.oil = 0;
    game.state = 'dead';
  }
}

function useCompass(now) {
  if (game.state !== 'playing' || game.oil < 9) return;
  const blocked = game.level.door && !game.level.door.open
    ? new Set([game.level.door.x + ',' + game.level.door.y]) : null;
  const target = game.level.door && !game.level.door.open && !game.hasKey && game.level.keyItem && !game.level.keyItem.taken
    ? game.level.keyItem : game.level.exit;
  const route = solveRoute(game.level.maze, game.player.x, game.player.y, target.x, target.y, blocked);
  if (!route || route.length < 2) return;
  game.oil -= 8;
  game.hintDir = { dx: route[1].x - route[0].x, dy: route[1].y - route[0].y };
  game.hintUntil = now + 3000;
}

function frame(now) {
  if (game.state === 'playing') {
    game.seconds = Math.floor((now - game.startedAt) / 1000);
  }
  ctx.fillStyle = '#f4e9d4';
  ctx.fillRect(0, 0, W, H);
  if (game.state === 'menu') {
    drawMenu(ctx, game, now);
  } else {
    drawHud(ctx, game);
    drawBoard(ctx, game, now);
    drawMinimap(ctx, game);
    drawControls(ctx, game);
    if (game.state === 'win') drawWinOverlay(ctx, game);
    if (game.state === 'dead') drawDeadOverlay(ctx, game);
  }
  requestAnimationFrame(frame);
}

// Input: keyboard (event.code so AZERTY/QWERTY both work) + mouse/touch.
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
window.addEventListener('keydown', (e) => {
  if (KEYS[e.code]) {
    e.preventDefault();
    tryMove(...KEYS[e.code]);
  } else if (e.code === 'KeyC' && game.state === 'playing') {
    const k = game.player.x + ',' + game.player.y;
    if (game.chalk.has(k)) game.chalk.delete(k); else game.chalk.add(k);
  } else if (e.code === 'KeyH') {
    useCompass(performance.now());
  } else if (e.code === 'KeyR' && game.state !== 'menu') {
    loadLevel(game.levelIdx);
  } else if (e.code === 'Enter' || e.code === 'Space') {
    if (game.state === 'menu') loadLevel(game.levelIdx);
    else if (game.state === 'win') {
      if (game.levelIdx >= 11) { game.state = 'menu'; game.levelIdx = 0; }
      else loadLevel(game.levelIdx + 1);
    } else if (game.state === 'dead') loadLevel(game.levelIdx);
  }
});

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * W;
  const my = ((e.clientY - rect.top) / rect.height) * H;
  if (game.state === 'menu') { loadLevel(game.levelIdx); return; }
  if (game.state === 'win') {
    if (game.levelIdx >= 11) { game.state = 'menu'; game.levelIdx = 0; }
    else loadLevel(game.levelIdx + 1);
    return;
  }
  if (game.state === 'dead') { loadLevel(game.levelIdx); return; }
  const { x: ox, y: oy, s } = boardOrigin(game.level.maze);
  const cx = Math.floor((mx - ox) / s), cy = Math.floor((my - oy) / s);
  const dx = cx - game.player.x, dy = cy - game.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) tryMove(dx, dy);
});

// Deterministic hooks for verification (screenshot states + text state).
window.render_game_to_text = () => JSON.stringify({
  state: game.state,
  level: game.levelIdx + 1,
  steps: game.steps,
  seconds: game.seconds,
  oil: Math.ceil(game.oil),
  par: game.level ? game.level.par : null,
  exploredPct: game.level ? Math.round((game.visited.size / (game.level.maze.cols * game.level.maze.rows)) * 100) : 0,
  hasKey: game.hasKey,
  doorOpen: game.level && game.level.door ? game.level.door.open : null,
});
window.__peta = { game, loadLevel, tryMove, useCompass, LEVELS };

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  applyShot(game, loadLevel, tryMove, useCompass, shot);
} else {
  loadLevel(0);
  game.state = 'menu';
}
requestAnimationFrame(frame);
