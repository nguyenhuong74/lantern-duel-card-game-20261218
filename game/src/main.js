// Lantern Duel — a festival card battle, original design.
// Two lantern keepers duel with a shared style of deck: spend energy to play
// cards that strike, shield, heal, draw or double the next blow. First keeper
// to dim the rival's health to zero wins the festival night.
// Controls: click/tap a card to play it, keys 1-7 play a card, Enter ends turn.
// Balance note: shields and heals keep games close, so double-blow cards are
// rare and energy cards never chain into a second full turn.

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

// Seeded RNG so screenshot shots are reproducible.
const params = new URLSearchParams(location.search);
let seed = parseInt(params.get('seed') || '7', 10) || 7;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const SUITS = [
  { name: 'Lantern', color: '#e63b2e', glyph: '🏮' },
  { name: 'Wave', color: '#1b7f9e', glyph: '🌊' },
  { name: 'Bamboo', color: '#2e8b57', glyph: '🎋' },
  { name: 'Coin', color: '#c9920e', glyph: '🪙' },
];
// Card pool: cost, kind, amount, flavour. Amounts are the readable numbers.
const POOL = [
  { name: 'Spark Strike', suit: 0, cost: 1, kind: 'attack', amt: 4, text: 'Deal 4 damage' },
  { name: 'Flame Arc', suit: 0, cost: 2, kind: 'attack', amt: 7, text: 'Deal 7 damage' },
  { name: 'Grand Lantern', suit: 0, cost: 3, kind: 'attack', amt: 11, text: 'Deal 11 damage' },
  { name: 'River Guard', suit: 1, cost: 1, kind: 'shield', amt: 5, text: 'Gain 5 shield' },
  { name: 'Deep Current', suit: 1, cost: 2, kind: 'shield', amt: 9, text: 'Gain 9 shield' },
  { name: 'Bamboo Tonic', suit: 2, cost: 1, kind: 'heal', amt: 4, text: 'Heal 4 health' },
  { name: 'Grove Blessing', suit: 2, cost: 2, kind: 'heal', amt: 8, text: 'Heal 8 health' },
  { name: 'Coin Trick', suit: 3, cost: 0, kind: 'draw', amt: 2, text: 'Draw 2 cards' },
  { name: 'Festival Drum', suit: 3, cost: 1, kind: 'double', amt: 2, text: 'Next attack x2' },
  { name: 'Ember Jab', suit: 0, cost: 0, kind: 'attack', amt: 2, text: 'Deal 2 damage' },
  { name: 'Mist Veil', suit: 1, cost: 1, kind: 'shield', amt: 4, text: 'Gain 4 shield, draw 1', draw: 1 },
  { name: 'Golden Hour', suit: 3, cost: 2, kind: 'energy', amt: 2, text: 'Gain 2 energy, draw 1', draw: 1 },
];
function buildDeck() {
  const deck = [];
  const recipe = [0,0,0,1,1,2,3,3,4,5,5,6,7,7,8,9,9,10,11,1];
  for (const i of recipe) deck.push({ ...POOL[i] });
  return shuffle(deck);
}

let state = 'title'; // title | play | win | lose
let player, enemy, turn, log = [], floats = [], playedFx = null, aiTimer = 0, hover = -1;
function newKeeper(name) {
  return { name, hp: 30, maxHp: 30, shield: 0, energy: 3, doubleNext: false,
           deck: buildDeck(), hand: [], discard: [] };
}
function draw(k, n) {
  for (let i = 0; i < n; i++) {
    if (!k.deck.length) { k.deck = shuffle(k.discard); k.discard = []; }
    if (k.deck.length && k.hand.length < 7) k.hand.push(k.deck.pop());
  }
}
function startGame() {
  player = newKeeper('You — Lantern Keeper');
  enemy = newKeeper('Rival Keeper');
  draw(player, 5); draw(enemy, 5);
  turn = 'player'; log = ['The festival duel begins. Play your cards!'];
  floats = []; playedFx = null; aiTimer = 0; state = 'play';
  announce('Duel started. Your health 30, rival health 30. Play a card or end your turn.');
}
function announce(t) { statusEl.textContent = t; }
function addLog(t) { log.unshift(t); log = log.slice(0, 4); }
function floatText(x, y, text, color) { floats.push({ x, y, text, color, t: 0 }); }

function applyCard(me, foe, card, fx, fy) {
  let msg = `${me.name.split(' ')[0]} played ${card.name}`;
  if (card.kind === 'attack') {
    let dmg = card.amt * (me.doubleNext ? 2 : 1);
    me.doubleNext = false;
    const blocked = Math.min(foe.shield, dmg);
    foe.shield -= blocked; dmg -= blocked;
    foe.hp = Math.max(0, foe.hp - dmg);
    msg += ` for ${card.amt}${blocked ? ` (${blocked} blocked)` : ''} damage`;
    floatText(fx, fy, `-${dmg + blocked}`, '#ffdf6b');
  } else if (card.kind === 'shield') {
    me.shield += card.amt; msg += ` (+${card.amt} shield)`;
    floatText(fx, fy, `+${card.amt} shield`, '#9be7ff');
  } else if (card.kind === 'heal') {
    const healed = Math.min(card.amt, me.maxHp - me.hp);
    me.hp += healed; msg += ` (+${healed} health)`;
    floatText(fx, fy, `+${healed} HP`, '#a7f3a0');
  } else if (card.kind === 'draw') {
    msg += ` (draw ${card.amt})`;
  } else if (card.kind === 'double') {
    me.doubleNext = true; msg += ' (next attack doubled)';
    floatText(fx, fy, 'NEXT x2', '#ffd1dc');
  } else if (card.kind === 'energy') {
    me.energy += card.amt; msg += ` (+${card.amt} energy)`;
    floatText(fx, fy, `+${card.amt} energy`, '#ffe9a8');
  }
  if (card.kind === 'draw') draw(me, card.amt);
  if (card.draw) draw(me, card.draw);
  addLog(msg);
  if (enemy.hp <= 0) { state = 'win'; announce('Victory! The rival keeper is defeated.'); }
  if (player.hp <= 0) { state = 'lose'; announce('Defeat. Your lanterns have gone out.'); }
}
function playCard(index) {
  if (state !== 'play' || turn !== 'player') return;
  const card = player.hand[index];
  if (!card || card.cost > player.energy) { addLog('Not enough energy for that card.'); return; }
  player.energy -= card.cost;
  player.hand.splice(index, 1); player.discard.push(card);
  playedFx = { card, t: 0, who: 'player' };
  applyCard(player, enemy, card, W * 0.5, H * 0.30);
  announce(`Played ${card.name}. Rival health ${enemy.hp}, your health ${player.hp}, energy ${player.energy}.`);
}
function endTurn() {
  if (state !== 'play' || turn !== 'player') return;
  turn = 'enemy'; aiTimer = 0.7;
  addLog('You end your turn. The rival acts…');
  announce('Rival turn.');
}
function aiStep() {
  // Simple readable AI: heal when hurt, shield sometimes, otherwise strike hard.
  const playable = enemy.hand.filter(c => c.cost <= enemy.energy);
  if (!playable.length) { finishEnemyTurn(); return; }
  let pick = null;
  if (enemy.hp <= 12) pick = playable.filter(c => c.kind === 'heal').sort((a,b)=>b.amt-a.amt)[0];
  if (!pick && enemy.shield === 0 && rnd() < 0.35) pick = playable.filter(c => c.kind === 'shield')[0];
  if (!pick) pick = playable.slice().sort((a,b) => (b.kind==='attack'?b.amt:0) - (a.kind==='attack'?a.amt:0))[0];
  enemy.energy -= pick.cost;
  enemy.hand.splice(enemy.hand.indexOf(pick), 1); enemy.discard.push(pick);
  playedFx = { card: pick, t: 0, who: 'enemy' };
  applyCard(enemy, player, pick, W * 0.5, H * 0.62);
  if (state === 'play') aiTimer = 0.85;
}
function finishEnemyTurn() {
  if (state !== 'play') return;
  turn = 'player';
  player.energy = 3; player.shield = Math.floor(player.shield / 2);
  enemy.energy = 3; enemy.shield = Math.floor(enemy.shield / 2);
  draw(player, 2); draw(enemy, 2);
  addLog('Your turn — energy refreshed to 3.');
  announce(`Your turn. Health ${player.hp}, rival ${enemy.hp}, energy 3.`);
}

// ---------- drawing ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function lantern(x, y, s, color, glow) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, s * 2.2);
  g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s * 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.72, s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5;
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(2, s * 0.72 * Math.cos(f * 1.6)), s, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#5b3a12';
  ctx.fillRect(x - s * 0.35, y - s - 4, s * 0.7, 6);
  ctx.fillRect(x - s * 0.35, y + s - 2, s * 0.7, 6);
  ctx.strokeStyle = '#d4a017'; ctx.beginPath();
  ctx.moveTo(x, y + s + 4); ctx.lineTo(x, y + s + 16); ctx.stroke();
}
function background(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a3d34'); g.addColorStop(0.55, '#0d5c4a'); g.addColorStop(1, '#06231f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // festival strings of lanterns
  const colors = ['#e63b2e', '#f2a007', '#e75480', '#2e9e6b', '#f6d743'];
  for (let row = 0; row < 2; row++) {
    const yBase = 26 + row * 54;
    ctx.strokeStyle = 'rgba(255,240,200,.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = yBase + Math.sin(x / W * Math.PI * 3 + row) * 14;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    const n = Math.max(6, Math.floor(W / 130));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * W / n;
      const y = yBase + Math.sin(x / W * Math.PI * 3 + row) * 14 + 26 + Math.sin(t * 1.4 + i) * 3;
      lantern(x, y, 15, colors[(i + row * 2) % colors.length], 'rgba(255,190,80,.20)');
    }
  }
  // table felt
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(W/2, H*0.56, W*0.46, H*0.34, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(212,160,23,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(W/2, H*0.56, W*0.46, H*0.34, 0, 0, 7); ctx.stroke();
}
function keeperPanel(k, x, y, alignRight) {
  const w = 330, h = 86;
  ctx.fillStyle = 'rgba(4,32,27,.88)'; rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2; rr(x, y, w, h, 14); ctx.stroke();
  ctx.fillStyle = '#fff6dd'; ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left'; ctx.fillText(k.name, x + 16, y + 30);
  // health bar
  const bw = w - 32;
  ctx.fillStyle = '#3a1512'; rr(x + 16, y + 42, bw, 20, 9); ctx.fill();
  ctx.fillStyle = k.hp > 10 ? '#e63b2e' : '#ff7a1a';
  if (k.hp > 0) { rr(x + 16, y + 42, bw * k.hp / k.maxHp, 20, 9); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${k.hp} / ${k.maxHp}`, x + w/2, y + 58);
  ctx.textAlign = 'left'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#9be7ff';
  ctx.fillText(`🛡 Shield ${k.shield}`, x + 16, y + 80);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`⚡ Energy ${k.energy}`, x + 170, y + 80);
  if (k.doubleNext) { ctx.fillStyle = '#ffd1dc'; ctx.fillText('NEXT x2', x + 262, y + 30); }
}
function drawCard(card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  ctx.save();
  if (opts.lift) y -= 18;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  ctx.fillStyle = opts.dim ? '#cfc4a5' : '#fff6dd';
  rr(x, y, w, h, 12); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = suit.color; ctx.lineWidth = 4; rr(x, y, w, h, 12); ctx.stroke();
  // cost badge
  ctx.fillStyle = '#123f9e'; ctx.beginPath(); ctx.arc(x + 22, y + 22, 17, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(card.cost), x + 22, y + 29);
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(suit.glyph, x + w - 24, y + 32);
  ctx.fillStyle = '#241a08'; ctx.font = 'bold 17px Georgia, serif';
  wrapText(card.name, x + w/2, y + 58, w - 14, 19, 2);
  ctx.fillStyle = suit.color; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(suit.name.toUpperCase(), x + w/2, y + h - 52);
  ctx.fillStyle = '#241a08'; ctx.font = 'bold 16px system-ui, sans-serif';
  wrapText(card.text, x + w/2, y + h - 30, w - 12, 18, 2);
  if (opts.key) {
    ctx.fillStyle = 'rgba(6,35,31,.85)';
    ctx.beginPath(); ctx.arc(x + w/2, y + h + 14, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(opts.key, x + w/2, y + h + 18);
  }
  ctx.restore();
}
function wrapText(text, cx, y, maxW, lh, maxLines) {
  const words = text.split(' '); const lines = []; let line = '';
  for (const wd of words) {
    if (ctx.measureText(line + ' ' + wd).width > maxW && line) { lines.push(line); line = wd; }
    else line = line ? line + ' ' + wd : wd;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, cx, y + i * lh));
}
function cardBack(x, y, w, h) {
  ctx.fillStyle = '#7a1f16'; rr(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 3; rr(x, y, w, h, 10); ctx.stroke();
  lantern(x + w/2, y + h/2, Math.min(w, h) * 0.30, '#f2a007', 'rgba(255,190,80,.35)');
}
function button(x, y, w, h, label, hot) {
  ctx.fillStyle = hot ? '#e63b2e' : '#8a2a20';
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5; rr(x, y, w, h, 14); ctx.stroke();
  ctx.fillStyle = '#fff6dd'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w/2, y + h/2 + 8);
  return { x, y, w, h };
}
let hitCards = [], hitButton = null, hitEnd = null;

function drawTitle(t) {
  background(t);
  lantern(W/2 - 210, H*0.34, 46, '#e63b2e', 'rgba(255,120,60,.35)');
  lantern(W/2 + 210, H*0.34, 46, '#f2a007', 'rgba(255,190,80,.35)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('LANTERN DUEL', W/2, H*0.34);
  ctx.fillStyle = '#fff6dd'; ctx.font = '26px Georgia, serif';
  ctx.fillText('A festival card battle of light and nerve', W/2, H*0.34 + 48);
  ctx.font = '20px system-ui, sans-serif'; ctx.fillStyle = '#d9f2e4';
  const lines = [
    'You and the Rival Keeper start with 30 HP and 3 energy each turn.',
    'Click a card (or press 1–7) to strike, shield, heal, draw or double a blow.',
    'Press Enter or End Turn when done. First to dim the rival to 0 HP wins!',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W/2, H*0.52 + i * 32));
  // sample cards
  const cw = 132, ch = 184;
  [POOL[1], POOL[4], POOL[6], POOL[8]].forEach((c, i) => {
    drawCard(c, W/2 - (cw*4 + 36)/2 + i * (cw + 12), H*0.64, cw, ch);
  });
  hitButton = button(W/2 - 130, H*0.64 + ch + 26, 260, 58, '▶  START DUEL', true);
}
function drawPlay(t) {
  background(t);
  keeperPanel(enemy, 28, 118);
  keeperPanel(player, 28, H - 300);
  // rival hand as card backs
  const bw = 74, bh = 104;
  enemy.hand.forEach((c, i) => {
    cardBack(W/2 - (enemy.hand.length * (bw + 8))/2 + i * (bw + 8), 112, bw, bh);
  });
  ctx.fillStyle = '#fff6dd'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Rival hand: ${enemy.hand.length} cards   ·   Deck ${enemy.deck.length}   ·   Discard ${enemy.discard.length}`, W/2, 240);
  // centre: last played card + log
  if (playedFx) {
    const s = 1 + Math.sin(Math.min(1, playedFx.t) * Math.PI) * 0.08;
    ctx.save(); ctx.translate(W/2, H*0.47); ctx.scale(s, s);
    drawCard(playedFx.card, -66, -92, 132, 184);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(4,32,27,.82)';
  rr(W - 372, 118, 344, 118, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(212,160,23,.7)'; ctx.lineWidth = 2; rr(W - 372, 118, 344, 118, 14); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(turn === 'player' ? '✦ Your turn' : '✦ Rival turn', W - 352, 146);
  ctx.fillStyle = '#eafff2'; ctx.font = '15px system-ui, sans-serif';
  log.forEach((l, i) => wrapTextLeft(l, W - 352, 172 + i * 20, 310));
  // player hand
  const cw = 138, ch = 192, gap = 12;
  const total = player.hand.length * cw + (player.hand.length - 1) * gap;
  const x0 = W/2 - total/2, y0 = H - ch - 44;
  hitCards = [];
  player.hand.forEach((card, i) => {
    const x = x0 + i * (cw + gap);
    drawCard(card, x, y0, cw, ch, {
      dim: card.cost > player.energy || turn !== 'player',
      lift: hover === i && turn === 'player',
      key: String(i + 1),
    });
    hitCards.push({ x, y: y0 - (hover === i ? 18 : 0), w: cw, h: ch, i });
  });
  ctx.fillStyle = '#fff6dd'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Your deck ${player.deck.length} · discard ${player.discard.length} · click a card to play it`, W/2, y0 - 16);
  hitEnd = button(W - 232, H - 300, 204, 60, turn === 'player' ? 'END TURN ⏎' : 'RIVAL…', turn === 'player');
  // floats
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y - f.t * 46);
    ctx.globalAlpha = 1;
  }
}
function wrapTextLeft(text, x, y, maxW) {
  let line = text;
  while (ctx.measureText(line).width > maxW && line.length > 4) line = line.slice(0, -2);
  if (line !== text) line = line.trimEnd() + '…';
  ctx.fillText(line, x, y);
}
function drawEnd(t, won) {
  background(t);
  ctx.textAlign = 'center';
  lantern(W/2, H*0.30, 58, won ? '#f6d743' : '#5a5a5a', won ? 'rgba(255,220,90,.5)' : 'rgba(120,120,120,.2)');
  ctx.fillStyle = won ? '#ffe9a8' : '#cfd8d3';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText(won ? '🏆 VICTORY!' : '🌑 DEFEAT', W/2, H*0.52);
  ctx.fillStyle = '#fff6dd'; ctx.font = '25px Georgia, serif';
  ctx.fillText(won ? 'Your lanterns outshine the rival keeper. The festival is yours!'
                   : 'Your lanterns have gone out… the rival keeper wins the night.', W/2, H*0.52 + 48);
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText(`Final health — You: ${player.hp} HP   ·   Rival: ${enemy.hp} HP`, W/2, H*0.52 + 96);
  hitButton = button(W/2 - 140, H*0.52 + 140, 280, 60, '↻  PLAY AGAIN', true);
}

// screenshot staging: ?shot=start|play|win|lose
const shot = params.get('shot');
if (shot === 'play' || shot === 'win' || shot === 'lose') {
  startGame();
  if (shot === 'play') {
    // mid-duel tableau: some damage, shields up, a card just played
    enemy.hp = 19; player.hp = 23; enemy.shield = 5; player.shield = 4;
    player.energy = 2;
    playedFx = { card: POOL[1], t: 0.4, who: 'player' };
    log = ['You played Flame Arc for 7 damage', 'Rival played River Guard (+5 shield)', 'Your turn — energy refreshed to 3.'];
    floats = [{ x: W*0.5, y: H*0.30, text: '-7', color: '#ffdf6b', t: 0.25 }];
  }
  if (shot === 'win') { enemy.hp = 0; player.hp = 14; state = 'win'; }
  if (shot === 'lose') { player.hp = 0; enemy.hp = 9; state = 'lose'; }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (state === 'play' && turn === 'enemy' && !shot) {
    aiTimer -= dt;
    if (aiTimer <= 0) aiStep();
  }
  if (playedFx) playedFx.t += dt * 1.6;
  floats = floats.filter(f => (f.t += dt) < 1.4);
  if (state === 'title') drawTitle(t);
  else if (state === 'play') drawPlay(t);
  else drawEnd(t, state === 'win');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function pos(e) {
  const r = cv.getBoundingClientRect();
  const p = e.touches ? e.touches[0] : e;
  return { x: p.clientX - r.left, y: p.clientY - r.top };
}
function inside(p, b) { return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
cv.addEventListener('pointermove', e => {
  const p = pos(e); hover = -1;
  for (const c of hitCards) if (inside(p, c)) hover = c.i;
  cv.style.cursor = (hover >= 0 || inside(p, hitButton) || inside(p, hitEnd)) ? 'pointer' : 'default';
});
cv.addEventListener('pointerdown', e => {
  const p = pos(e);
  if (state === 'title' || state === 'win' || state === 'lose') {
    if (inside(p, hitButton)) startGame();
    return;
  }
  if (inside(p, hitEnd)) { endTurn(); return; }
  for (const c of hitCards) if (inside(p, c)) { playCard(c.i); return; }
});
window.addEventListener('keydown', e => {
  if (state === 'title' || state === 'win' || state === 'lose') {
    if (e.key === 'Enter' || e.key === ' ') startGame();
    return;
  }
  if (e.key === 'Enter') endTurn();
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 7) playCard(n - 1);
});
