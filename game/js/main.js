// Boot, input, HUD wiring, scene presets for screenshots.
'use strict';
// FIREBREAK — Pinecrest Valley. A water-bomber sortie over a 3D valley.
let game = newSortie();
const $ = id => document.getElementById(id);

function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function updateHud(g) {
  const p = g.plane;
  $('clock').textContent = fmtClock(g.clock);
  $('fires').textContent = g.fires.filter(f => !f.out).length;
  $('score').textContent = g.score.toLocaleString('en-US');
  const hdg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  $('hdg').textContent = String(Math.round(hdg)).padStart(3, '0') + '°';
  const kmh = Math.round(p.speed * 3.6);
  $('spd').textContent = kmh;
  $('alt').textContent = Math.max(0, Math.round(p.y - groundHeight(p.x, p.z)));
  $('spdN').style.transform = `translateX(-50%) rotate(${-120 + Math.min(240, kmh * 0.62)}deg)`;
  $('altN').style.transform = `translateX(-50%) rotate(${-120 + Math.min(240, p.y * 0.26)}deg)`;
  $('waterfill').style.width = p.water + '%';
  $('hullfill').style.width = Math.max(0, p.hull) + '%';
  $('msg').textContent = g.messageT > 0 ? g.message : '';
}
function showScreen(title, sub, body, button) {
  const s = $('screen');
  s.style.display = 'flex';
  s.querySelector('h1').textContent = title;
  s.querySelector('h2').textContent = sub;
  s.querySelector('p').textContent = body;
  $('fly').textContent = button;
}
function startSortie() {
  game = newSortie();
  game.mode = 'fly';
  $('screen').style.display = 'none';
  say(game, 'SIX FIRES BURNING — SCOOP, DROP, REPEAT');
}
$('fly').addEventListener('click', startSortie);
window.addEventListener('keydown', e => {
  if (['Space', 'ShiftLeft', 'ControlLeft'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space') dropWater(game);
  if (e.code === 'KeyP' && (game.mode === 'fly' || game.mode === 'paused')) {
    game.mode = game.mode === 'fly' ? 'paused' : 'fly';
    if (game.mode === 'paused') showScreen('PAUSED', 'PINECREST VALLEY', 'The fires keep burning while you rest. Press P or FLY to get back in the air.', 'FLY');
    else $('screen').style.display = 'none';
  }
  if (e.code === 'KeyR') startSortie();
  if (e.code === 'Enter' && game.mode !== 'fly') startSortie();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('mousemove', e => {
  mouseSteer.active = true;
  mouseSteer.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2.4));
  mouseSteer.y = Math.max(-1, Math.min(1, (0.5 - e.clientY / window.innerHeight) * 2.2));
});
window.addEventListener('mouseleave', () => { mouseSteer.active = false; });

// Screenshot scenes: ?scene=lake|fire|village poses the bomber mid-action.
const scene = new URLSearchParams(location.search).get('scene');
if (scene) {
  game.mode = 'fly';
  $('screen').style.display = 'none';
  const p = game.plane;
  if (scene === 'lake') {
    Object.assign(p, { x: LAKE.x - 390, y: 105, z: LAKE.z + 310, heading: 0.85, speed: 66, water: 64 });
    game.scooping = false;
  } else if (scene === 'fire') {
    const f = game.fires[0];
    Object.assign(p, { x: f.x - 560, y: f.h + 235, z: f.z + 560, heading: 0.76, speed: 72, water: 100 });
    game.score = 2450;
  } else if (scene === 'village') {
    Object.assign(p, { x: VILLAGE.x - 620, y: 300, z: VILLAGE.z + 560, heading: 0.84, speed: 78, water: 38 });
    game.fires[2].out = true; game.fires[4].out = true; game.score = 4760;
  }
  say(game, scene === 'lake' ? 'SCOOPING… 64%' : scene === 'fire' ? 'WATER AWAY!' : 'FIRE OUT! +700 — 4 TO GO');
  game.messageT = 99;
  if (scene === 'fire') dropWater(game);
}
let last = performance.now();
function frame(now) {
  if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) resize();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const before = game.mode;
  if (scene) { game.t += dt; for (const f of game.fires) f.smoke += dt; }
  else stepGame(game, dt);
  if (before === 'fly' && game.mode === 'won')
    showScreen('VALLEY SAVED', 'ALL SIX FIRES OUT',
      `Pinecrest Valley breathes again. Score ${game.score.toLocaleString('en-US')} with ${fmtClock(game.clock)} to spare and ${Math.round(game.plane.hull)}% hull left.`, 'FLY AGAIN');
  if (before === 'fly' && game.mode === 'lost')
    showScreen('SORTIE LOST', game.plane.hull <= 0 ? 'THE BOMBER IS DOWN' : 'OUT OF TIME',
      `The fires win this round. Score ${game.score.toLocaleString('en-US')}. Scoop low, drop on the marker, and bank gently with a full tank.`, 'TRY AGAIN');
  render(game);
  updateHud(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
