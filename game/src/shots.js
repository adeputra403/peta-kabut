// Deterministic screenshot states (?shot=play|late|win|menu).
// Each state replays real moves through tryMove, so the HUD numbers, the ink
// trail, the minimap fill and the oil bar all match what a player would see.
import { solveRoute, distancesFrom } from './maze.js';

function walkRoute(game, tryMove, route, upto) {
  for (let i = 1; i < Math.min(upto, route.length); i++) {
    tryMove(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
  }
}

// Walk into a side branch and back out, so the trail shows a real wrong turn.
function detour(game, tryMove) {
  const { maze } = game.level;
  const dist = distancesFrom(maze, game.player.x, game.player.y, null);
  const routeSet = new Set(game.level.route.map((c) => c.x + ',' + c.y));
  let target = null;
  for (const [k, d] of dist) {
    if (d < 3 || d > 6) continue;
    const x = k % maze.cols, y = Math.floor(k / maze.cols);
    if (routeSet.has(x + ',' + y) || game.visited.has(x + ',' + y)) continue;
    target = { x, y };
    break;
  }
  if (!target) return;
  const there = solveRoute(maze, game.player.x, game.player.y, target.x, target.y, null);
  if (there) walkRoute(game, tryMove, there, there.length);
  const back = solveRoute(maze, game.player.x, game.player.y, game.level.route[0].x, game.level.route[0].y, null);
  // Return only partway: stop at the nearest route cell.
  if (back) {
    for (let i = 1; i < back.length; i++) {
      tryMove(back[i].x - back[i - 1].x, back[i].y - back[i - 1].y);
      if (routeSet.has(game.player.x + ',' + game.player.y)) break;
    }
  }
}

export function applyShot(game, loadLevel, tryMove, useCompass, shot) {
  if (shot === 'menu') {
    loadLevel(2);
    game.completed = new Set([0, 1]);
    game.stars = { 0: 3, 1: 2 };
    game.levelIdx = 2;
    game.state = 'menu';
    return;
  }
  if (shot === 'play') {
    // Level 3 mid-run: route partly walked, one wrong turn, minimap filling.
    loadLevel(2);
    const route = game.level.route;
    walkRoute(game, tryMove, route, Math.floor(route.length * 0.3));
    detour(game, tryMove);
    const resume = solveRoute(game.level.maze, game.player.x, game.player.y, game.level.exit.x, game.level.exit.y, null);
    if (resume) walkRoute(game, tryMove, resume, Math.floor(resume.length * 0.35));
    game.seconds = 42;
    game.startedAt = performance.now() - 42000;
    return;
  }
  if (shot === 'late') {
    // Level 8: key fetched, door opened, chalk marks down, compass lit.
    loadLevel(7);
    const { maze, keyItem, door, exit } = game.level;
    const blocked = new Set([door.x + ',' + door.y]);
    const toKey = solveRoute(maze, game.player.x, game.player.y, keyItem.x, keyItem.y, blocked);
    if (toKey) walkRoute(game, tryMove, toKey, toKey.length);
    const toDoor = solveRoute(maze, game.player.x, game.player.y, door.x, door.y, null);
    if (toDoor) walkRoute(game, tryMove, toDoor, toDoor.length);
    const onward = solveRoute(maze, game.player.x, game.player.y, exit.x, exit.y, null);
    if (onward) walkRoute(game, tryMove, onward, Math.floor(onward.length * 0.4));
    // Chalk marks at two junctions behind the player.
    const trailPts = game.trail.filter((_, i) => i % 9 === 4).slice(0, 3);
    for (const p of trailPts) game.chalk.add(p.x + ',' + p.y);
    useCompass(performance.now());
    game.seconds = 97;
    game.startedAt = performance.now() - 97000;
    return;
  }
  if (shot === 'win') {
    // Level 5 completed with a near-par run.
    loadLevel(4);
    const { maze, keyItem, door, exit } = game.level;
    const blocked = new Set([door.x + ',' + door.y]);
    const toKey = solveRoute(maze, game.player.x, game.player.y, keyItem.x, keyItem.y, blocked);
    if (toKey) walkRoute(game, tryMove, toKey, toKey.length);
    const toExit = solveRoute(maze, game.player.x, game.player.y, exit.x, exit.y, null);
    if (toExit) walkRoute(game, tryMove, toExit, toExit.length);
    game.seconds = 64;
    game.startedAt = performance.now() - 64000;
  }
}
