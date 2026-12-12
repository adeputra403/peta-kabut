// All drawing: parchment map style — bright paper, dark ink walls, so walls,
// corridors, the player and the exit read at a glance even at 768 px.
// Layout (1280x720 logical): HUD bar on top, maze board left, minimap panel
// right ("PETA") that fills in as the player walks, controls strip below.

export const W = 1280;
export const H = 720;
export const BOARD = { x: 24, y: 88, w: 820, h: 540 };
export const PANEL = { x: 868, y: 88, w: 388, h: 540 };

const INK = '#2b2118';
const PAPER = '#f4e9d4';
const FLOOR = '#fbf5e6';
const FLOOR_SEEN = '#f1dfae';
const FOG = 'rgba(120,105,80,0.35)';
const GOLD = '#d9930d';
const TEAL = '#147d7d';
const RED = '#b3372a';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cellSize(maze) {
  return Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows);
}

export function boardOrigin(maze) {
  const s = cellSize(maze);
  return {
    x: BOARD.x + (BOARD.w - s * maze.cols) / 2,
    y: BOARD.y + (BOARD.h - s * maze.rows) / 2,
    s,
  };
}

function drawWalls(ctx, maze, ox, oy, s, lw, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'square';
  ctx.beginPath();
  for (const c of maze.cells) {
    const x = ox + c.x * s, y = oy + c.y * s;
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + s, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + s); }
    if (c.x === maze.cols - 1 && c.e) { ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + s); }
    if (c.y === maze.rows - 1 && c.s) { ctx.moveTo(x, y + s); ctx.lineTo(x + s, y + s); }
  }
  ctx.stroke();
}

function drawKey(ctx, cx, cy, r) {
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, r * 0.32);
  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.9, cy);
  ctx.moveTo(cx + r * 0.55, cy);
  ctx.lineTo(cx + r * 0.55, cy + r * 0.45);
  ctx.moveTo(cx + r * 0.9, cy);
  ctx.lineTo(cx + r * 0.9, cy + r * 0.45);
  ctx.stroke();
}

function drawFlask(ctx, cx, cy, r) {
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.85, cy + r * 0.2, cx + r * 0.6, cy + r * 0.55);
  ctx.quadraticCurveTo(cx + r * 0.35, cy + r, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.35, cy + r, cx - r * 0.6, cy + r * 0.55);
  ctx.quadraticCurveTo(cx - r * 0.85, cy + r * 0.2, cx, cy - r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy + r * 0.25, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

function drawExit(ctx, cx, cy, s) {
  const w = s * 0.78, h = s * 0.86;
  ctx.fillStyle = GOLD;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, s * 0.16);
  ctx.fill();
  ctx.fillStyle = '#7a5200';
  roundRect(ctx, cx - w / 2 + 3, cy - h / 2 + 3, w - 6, h - 6, s * 0.12);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.max(14, s * 0.58)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', cx, cy + 1);
}

function drawPlayer(ctx, cx, cy, s, t) {
  // Lantern glow
  const glow = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 2.6);
  glow.addColorStop(0, 'rgba(255,190,60,0.35)');
  glow.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Keeper body
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.08, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand
  const flick = 0.85 + 0.15 * Math.sin(t / 90);
  ctx.fillStyle = `rgba(255,${Math.round(180 * flick)},40,1)`;
  roundRect(ctx, cx + s * 0.24, cy - s * 0.05, s * 0.22, s * 0.30, 3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawDoor(ctx, cx, cy, s, open) {
  const w = s * 0.8, h = s * 0.88;
  ctx.fillStyle = open ? '#9b7b4f' : '#6e4f2a';
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (open) {
    ctx.fillStyle = '#fff3cf';
    ctx.font = `bold ${Math.max(10, s * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', cx, cy);
  } else {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.06, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.08, s * 0.13, Math.PI, 0);
    ctx.stroke();
  }
}

export function drawBoard(ctx, game, t) {
  const { level, player, visited, trail, chalk, hintUntil, hintDir } = game;
  const maze = level.maze;
  const { x: ox, y: oy, s } = boardOrigin(maze);

  // Paper frame
  ctx.fillStyle = '#e7d7b4';
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 10);
  ctx.fill();
  ctx.fillStyle = FLOOR;
  ctx.fillRect(ox, oy, s * maze.cols, s * maze.rows);

  // Explored tint + fog on unexplored cells (walls stay readable).
  for (const c of maze.cells) {
    const x = ox + c.x * s, y = oy + c.y * s;
    if (visited.has(c.x + ',' + c.y)) {
      ctx.fillStyle = FLOOR_SEEN;
      ctx.fillRect(x, y, s, s);
    } else {
      ctx.fillStyle = FOG;
      ctx.fillRect(x, y, s, s);
    }
  }

  // Ink trail of the route walked so far.
  if (trail.length > 1) {
    ctx.strokeStyle = 'rgba(43,33,24,0.55)';
    ctx.lineWidth = Math.max(2, s * 0.14);
    ctx.setLineDash([s * 0.22, s * 0.16]);
    ctx.beginPath();
    trail.forEach((p, i) => {
      const cx = ox + (p.x + 0.5) * s, cy = oy + (p.y + 0.5) * s;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Chalk marks (tool: mark a junction so you do not loop).
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, s * 0.12);
  for (const k of chalk) {
    const [cx0, cy0] = k.split(',').map(Number);
    const cx = ox + (cx0 + 0.5) * s, cy = oy + (cy0 + 0.5) * s, r = s * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  drawWalls(ctx, maze, ox, oy, s, Math.max(3, s * 0.14), INK);

  // Start marker
  ctx.fillStyle = TEAL;
  ctx.font = `bold ${Math.max(9, s * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MULAI', ox + (level.start.x + 0.5) * s, oy + (level.start.y + 0.82) * s);

  // Items
  for (const f of level.flasks) {
    if (!f.taken) drawFlask(ctx, ox + (f.x + 0.5) * s, oy + (f.y + 0.5) * s, s * 0.3);
  }
  if (level.keyItem && !level.keyItem.taken) {
    drawKey(ctx, ox + (level.keyItem.x + 0.5) * s, oy + (level.keyItem.y + 0.5) * s, s * 0.42);
  }
  if (level.door) {
    drawDoor(ctx, ox + (level.door.x + 0.5) * s, oy + (level.door.y + 0.5) * s, s, level.door.open);
  }
  drawExit(ctx, ox + (level.exit.x + 0.5) * s, oy + (level.exit.y + 0.5) * s, s);

  // Compass hint arrow
  if (hintDir && t < hintUntil) {
    const cx = ox + (player.x + 0.5) * s, cy = oy + (player.y + 0.5) * s;
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = Math.max(3, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + hintDir.dx * s * 1.1, cy + hintDir.dy * s * 1.1);
    ctx.stroke();
    ctx.beginPath();
    const tipX = cx + hintDir.dx * s * 1.35, tipY = cy + hintDir.dy * s * 1.35;
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - hintDir.dx * s * 0.3 - hintDir.dy * s * 0.18, tipY - hintDir.dy * s * 0.3 + hintDir.dx * s * 0.18);
    ctx.lineTo(tipX - hintDir.dx * s * 0.3 + hintDir.dy * s * 0.18, tipY - hintDir.dy * s * 0.3 - hintDir.dx * s * 0.18);
    ctx.closePath();
    ctx.fill();
  }

  drawPlayer(ctx, ox + (player.x + 0.5) * s, oy + (player.y + 0.5) * s, s, t);
}

export function drawMinimap(ctx, game) {
  const { level, player, visited } = game;
  const maze = level.maze;
  const mapBox = { x: PANEL.x + 18, y: PANEL.y + 56, w: PANEL.w - 36, h: 300 };
  const s = Math.min(mapBox.w / maze.cols, mapBox.h / maze.rows);
  const ox = mapBox.x + (mapBox.w - s * maze.cols) / 2;
  const oy = mapBox.y + (mapBox.h - s * maze.rows) / 2;

  ctx.fillStyle = '#e7d7b4';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PETA — terisi sambil jalan', PANEL.x + 18, PANEL.y + 38);

  // Fog base, then only explored cells get inked in.
  ctx.fillStyle = '#8d7c5c';
  ctx.fillRect(ox, oy, s * maze.cols, s * maze.rows);
  for (const c of maze.cells) {
    if (!visited.has(c.x + ',' + c.y)) continue;
    ctx.fillStyle = FLOOR_SEEN;
    ctx.fillRect(ox + c.x * s, oy + c.y * s, s, s);
  }
  // Ink walls only where explored.
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, s * 0.16);
  ctx.beginPath();
  for (const c of maze.cells) {
    if (!visited.has(c.x + ',' + c.y)) continue;
    const x = ox + c.x * s, y = oy + c.y * s;
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + s, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + s); }
    if (c.e) { ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + s); }
    if (c.s) { ctx.moveTo(x, y + s); ctx.lineTo(x + s, y + s); }
  }
  ctx.stroke();

  // Exit beacon: marked from the start, route unknown through fog.
  const ex = ox + (level.exit.x + 0.5) * s, ey = oy + (level.exit.y + 0.5) * s;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(5, s * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5200';
  ctx.font = `bold ${Math.max(9, s * 0.55)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', ex, ey + 1);

  if (level.keyItem && !level.keyItem.taken && visited.has(level.keyItem.x + ',' + level.keyItem.y)) {
    drawKey(ctx, ox + (level.keyItem.x + 0.5) * s, oy + (level.keyItem.y + 0.5) * s, Math.max(6, s * 0.4));
  }
  if (level.door && visited.has(level.door.x + ',' + level.door.y)) {
    ctx.fillStyle = level.door.open ? '#9b7b4f' : '#6e4f2a';
    ctx.fillRect(ox + level.door.x * s + 1, oy + level.door.y * s + 1, s - 2, s - 2);
  }

  // Player dot
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(ox + (player.x + 0.5) * s, oy + (player.y + 0.5) * s, Math.max(4, s * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Explored percentage + legend
  const pct = Math.round((visited.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = INK;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Peta terisi: ${pct}%`, PANEL.x + 18, mapBox.y + mapBox.h + 34);
  ctx.font = '17px system-ui, sans-serif';
  const ly = mapBox.y + mapBox.h + 66;
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(PANEL.x + 28, ly - 6, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText('kamu (penjaga lentera)', PANEL.x + 44, ly);
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(PANEL.x + 28, ly + 24, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText('★ jalan keluar (exit)', PANEL.x + 44, ly + 30);
  drawKey(ctx, PANEL.x + 28, ly + 54, 10);
  ctx.fillText('kunci pintu', PANEL.x + 44, ly + 60);
  drawFlask(ctx, PANEL.x + 28, ly + 86, 9);
  ctx.fillStyle = INK;
  ctx.fillText('minyak lentera (+25)', PANEL.x + 44, ly + 92);
}

export function drawHud(ctx, game) {
  const { levelIdx, steps, seconds, oil, oilMax, level, hasKey } = game;
  ctx.fillStyle = INK;
  roundRect(ctx, 0, 0, W, 72, 0);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PETA KABUT', 24, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const mm = Math.floor(seconds / 60), ss = String(seconds % 60).padStart(2, '0');
  ctx.fillText(`LEVEL ${levelIdx + 1}/12`, 300, 38);
  ctx.fillText(`WAKTU ${mm}:${ss}`, 500, 38);
  ctx.fillText(`LANGKAH ${steps}`, 700, 38);
  ctx.fillText(`PAR ${level.par}`, 920, 38);
  // Oil bar
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('MINYAK', 1050, 24);
  ctx.fillStyle = '#4a3b28';
  roundRect(ctx, 1050, 36, 200, 16, 8);
  ctx.fill();
  const frac = Math.max(0, oil / oilMax);
  ctx.fillStyle = frac > 0.3 ? '#ffb02e' : RED;
  roundRect(ctx, 1050, 36, 200 * frac, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(oil)}/${oilMax}`, 1050, 64);
  if (hasKey) {
    drawKey(ctx, 1010, 38, 14);
  }
}

export function drawControls(ctx, game) {
  ctx.fillStyle = INK;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Gerak: WASD / panah / klik petak sebelah', 24, 668);
  ctx.fillText('C = tanda kapur', 520, 668);
  ctx.fillText('H = kompas (−8 minyak)', 720, 668);
  ctx.fillText('R = ulang level', 1010, 668);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#5a4a33';
  ctx.fillText('Salah belok membakar minyak 2× — petakan 12 labirin dan keluar sebelum lentera padam.', 24, 696);
}

export function drawWinOverlay(ctx, game) {
  const { steps, seconds, level, levelIdx } = game;
  ctx.fillStyle = 'rgba(43,33,24,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  roundRect(ctx, W / 2 - 320, H / 2 - 190, 640, 380, 16);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.stroke();
  const stars = steps <= level.par ? 3 : steps <= Math.round(level.par * 1.5) ? 2 : 1;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText(`LEVEL ${levelIdx + 1} SELESAI!`, W / 2, H / 2 - 110);
  ctx.font = '64px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, H / 2 - 40);
  const mm = Math.floor(seconds / 60), ss = String(seconds % 60).padStart(2, '0');
  ctx.fillStyle = INK;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`Langkah ${steps} · Par ${level.par} · Waktu ${mm}:${ss}`, W / 2, H / 2 + 30);
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText(stars === 3 ? 'Rute sempurna — tidak ada minyak terbuang!' : 'Keluar juga! Coba rute lebih pendek untuk 3 bintang.', W / 2, H / 2 + 72);
  ctx.fillStyle = TEAL;
  roundRect(ctx, W / 2 - 230, H / 2 + 100, 460, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(levelIdx >= 11 ? 'TEKAN ENTER — TAMAT' : 'TEKAN ENTER — LEVEL BERIKUTNYA', W / 2, H / 2 + 130);
}

export function drawDeadOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(43,33,24,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  roundRect(ctx, W / 2 - 320, H / 2 - 160, 640, 320, 16);
  ctx.fill();
  ctx.fillStyle = RED;
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('LENTERA PADAM!', W / 2, H / 2 - 70);
  ctx.fillStyle = INK;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Minyak habis — terlalu banyak salah belok.', W / 2, H / 2 - 20);
  ctx.fillText(`Kamu sempat memetakan ${game.visited.size} petak.`, W / 2, H / 2 + 16);
  ctx.fillStyle = TEAL;
  roundRect(ctx, W / 2 - 150, H / 2 + 50, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('TEKAN R — COBA LAGI', W / 2, H / 2 + 80);
}

export function drawMenu(ctx, game, t) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('PETA KABUT', W / 2, 92);
  ctx.font = '23px system-ui, sans-serif';
  ctx.fillStyle = '#5a4a33';
  ctx.fillText('Seorang penjaga lentera harus memetakan 12 labirin berkabut', W / 2, 132);
  ctx.fillText('dan menemukan jalan keluar sebelum minyaknya habis.', W / 2, 162);

  // 12 level cards in 3 size tiers.
  const tiers = ['KECIL 15×11', 'SEDANG 21×15', 'BESAR 27×19'];
  for (let i = 0; i < 12; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 190 + col * 235, y = 205 + row * 128;
    const done = game.completed.has(i);
    const current = i === game.levelIdx;
    ctx.fillStyle = done ? '#dcebc8' : current ? '#ffe9a8' : '#fbf5e6';
    roundRect(ctx, x, y, 205, 104, 12);
    ctx.fill();
    ctx.strokeStyle = current ? GOLD : INK;
    ctx.lineWidth = current ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LEVEL ${i + 1}`, x + 102, y + 38);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#5a4a33';
    ctx.fillText(tiers[row], x + 102, y + 64);
    ctx.fillStyle = GOLD;
    ctx.font = '22px system-ui, sans-serif';
    const st = game.stars[i] || 0;
    ctx.fillText(done ? '★'.repeat(st) + '☆'.repeat(3 - st) : (i >= 3 ? '🔑 kunci & pintu' : '—'), x + 102, y + 90);
  }
  ctx.fillStyle = TEAL;
  roundRect(ctx, W / 2 - 190, 610, 380, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('KLIK / ENTER — MULAI', W / 2, 648);
  ctx.fillStyle = '#5a4a33';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Gerak: WASD / panah / klik · C tanda kapur · H kompas · Salah belok = minyak 2×', W / 2, 692);
}
