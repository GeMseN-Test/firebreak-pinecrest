// Flight model, scoop and drop logic, fire spread, scoring.
'use strict';
const keys = {};
let mouseSteer = { x: 0, y: 0, active: false };

function newSortie() {
  return {
    mode: 'menu',           // menu | fly | paused | won | lost
    t: 0, clock: 240, score: 0,
    plane: {
      x: -1500, y: 330, z: 1500, heading: -2.25, pitch: 0, bank: 0,
      speed: 62, water: 100, hull: 100, prop: 0,
    },
    fires: makeFires(),
    drops: [], splashes: [], message: '', messageT: 0,
    scooping: false, shake: 0,
  };
}
function say(g, text) { g.message = text; g.messageT = 3.2; }

function stepFlight(g, dt) {
  const p = g.plane;
  const pitchIn = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + (mouseSteer.active ? mouseSteer.y : 0);
  const bankIn = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (mouseSteer.active ? mouseSteer.x : 0);
  p.pitch += (pitchIn * 0.42 - p.pitch) * Math.min(1, dt * 2.6);
  p.bank += (bankIn * 0.85 - p.bank) * Math.min(1, dt * 2.2);
  if (keys.ShiftLeft || keys.ShiftRight) p.speed += 26 * dt;
  if (keys.ControlLeft || keys.ControlRight) p.speed -= 30 * dt;
  p.speed += (58 - p.speed) * dt * 0.12 - Math.sin(p.pitch) * 34 * dt;
  p.speed = Math.max(34, Math.min(118, p.speed));
  p.heading += Math.sin(p.bank) * dt * (46 / p.speed) * 1.55;
  const vx = Math.sin(p.heading) * Math.cos(p.pitch) * p.speed;
  const vz = -Math.cos(p.heading) * Math.cos(p.pitch) * p.speed;
  const vy = Math.sin(p.pitch) * p.speed;
  p.x += vx * dt; p.z += vz * dt; p.y += vy * dt;
  p.prop += dt * (18 + p.speed * 0.55);
  // Hard banking with a full tank spills water over the side.
  if (Math.abs(p.bank) > 0.62 && p.water > 0) p.water = Math.max(0, p.water - dt * 7);
  // Valley walls turn you gently back instead of ending the sortie.
  const edge = WORLD * 0.52;
  if (Math.abs(p.x) > edge || Math.abs(p.z) > edge) {
    p.x = Math.max(-edge, Math.min(edge, p.x));
    p.z = Math.max(-edge, Math.min(edge, p.z));
    say(g, 'TURN BACK — LEAVING PINECREST VALLEY');
  }
  const ground = groundHeight(p.x, p.z);
  // Scooping: low and slow over the lake fills the tank.
  g.scooping = overLake(p.x, p.z) && p.y > 1 && p.y < 26 && p.speed < 88;
  if (g.scooping && p.water < 100) {
    p.water = Math.min(100, p.water + dt * 30);
    p.hull = Math.max(0, p.hull - dt * 1.1);
    if (p.water >= 100) say(g, 'TANK FULL — GO GET THE FIRES');
    else say(g, 'SCOOPING… ' + Math.round(p.water) + '%');
  }
  if (p.y < ground + 7) {
    const gentle = Math.abs(p.pitch) < 0.16 && Math.abs(p.bank) < 0.3;
    if (overLake(p.x, p.z) && gentle) { p.y = Math.max(p.y, 4); }
    else if (gentle && p.speed < 52) { p.y = ground + 7; p.hull -= dt * 4; say(g, 'ROUGH GROUND — CLIMB!'); }
    else {
      p.hull -= dt * 46; g.shake = 0.7; p.y = ground + 7; p.pitch = Math.max(p.pitch, 0.12);
      say(g, 'TERRAIN! HULL TAKING DAMAGE');
    }
  }
  p.y = Math.min(p.y, 980);
  g.shake = Math.max(0, g.shake - dt * 1.8);
}

function dropWater(g) {
  const p = g.plane;
  if (g.mode !== 'fly' || p.water < 12) { if (p.water < 12) say(g, 'TANK EMPTY — SCOOP THE LAKE'); return; }
  const amount = p.water;
  p.water = 0;
  g.drops.push({
    x: p.x, y: p.y - 4, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.92,
    vz: -Math.cos(p.heading) * p.speed * 0.92,
    vy: -4, amount, life: 0,
  });
  say(g, 'WATER AWAY!');
}
// Where the water will land if dropped now — the marker the pilot aims with.
function predictedLanding(g) {
  const p = g.plane;
  let x = p.x, y = p.y - 4, z = p.z, vy = -4;
  const vx = Math.sin(p.heading) * p.speed * 0.92;
  const vz = -Math.cos(p.heading) * p.speed * 0.92;
  for (let i = 0; i < 240; i++) {
    vy -= 26 * 0.05; x += vx * 0.05; z += vz * 0.05; y += vy * 0.05;
    if (y <= groundHeight(x, z) + 2) break;
  }
  return { x, z };
}
function stepDrops(g, dt) {
  for (const d of g.drops) {
    d.life += dt; d.vy -= 26 * dt;
    d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
    const ground = groundHeight(d.x, d.z);
    if (d.y <= ground + 3) {
      d.dead = true;
      g.splashes.push({ x: d.x, z: d.z, h: ground, t: 0, big: d.amount });
      let hit = 0;
      for (const f of g.fires) {
        if (f.out) continue;
        const dist = Math.hypot(d.x - f.x, d.z - f.z);
        if (dist < f.radius + 95) {
          const power = d.amount * Math.max(0.25, 1 - dist / (f.radius + 160));
          f.health -= power; hit += power;
          if (f.health <= 0 && !f.out) {
            f.out = true; g.score += 700;
            say(g, 'FIRE OUT! +' + 700 + ' — ' + g.fires.filter(o => !o.out).length + ' TO GO');
          }
        }
      }
      if (hit > 4) g.score += Math.round(hit * 3);
      else say(g, 'MISSED THE FIRE — WATCH THE MARKER');
    }
  }
  g.drops = g.drops.filter(d => !d.dead);
  for (const s of g.splashes) s.t += dt;
  g.splashes = g.splashes.filter(s => s.t < 2.4);
}
function stepFires(g, dt) {
  for (const f of g.fires) {
    if (f.out) continue;
    f.health = Math.min(150, f.health + dt * 0.55);       // fires regrow
    f.radius = Math.min(190, f.radius + dt * 0.35);        // and spread
    f.smoke += dt;
  }
}
function stepGame(g, dt) {
  if (g.mode !== 'fly') return;
  g.t += dt; g.clock -= dt;
  stepFlight(g, dt); stepDrops(g, dt); stepFires(g, dt);
  if (g.messageT > 0) g.messageT -= dt;
  if (g.fires.every(f => f.out)) {
    g.mode = 'won';
    g.score += Math.round(g.clock) * 10 + Math.round(g.plane.hull) * 5;
  } else if (g.plane.hull <= 0) g.mode = 'lost';
  else if (g.clock <= 0) g.mode = 'lost';
}
