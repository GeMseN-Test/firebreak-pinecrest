// Chase-camera 3D renderer: terrain mesh, forest, lake, fires, bomber.
'use strict';
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
let VW = 0, VH = 0;
function resize() {
  VW = canvas.width = window.innerWidth;
  VH = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize); resize();

function makeCamera(g) {
  const p = g.plane;
  const back = 52, up = 17;
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const shakeX = g.shake ? (Math.random() - 0.5) * g.shake * 14 : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * g.shake * 10 : 0;
  return {
    x: p.x - fx * back, y: p.y + up, z: p.z - fz * back,
    heading: p.heading, pitch: p.pitch * 0.55 - 0.06,
    focal: VH * 1.05, shakeX, shakeY,
  };
}
// World point -> screen. Returns null behind the camera.
function project(cam, x, y, z) {
  let dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const ch = Math.cos(cam.heading), sh = Math.sin(cam.heading);
  let rx = dx * ch + dz * sh;            // right vector (cosH, sinH)
  let rz = dx * sh - dz * ch;            // forward depth after yaw
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const ry = dy * cp - rz * sp;
  const depth = dy * sp + rz * cp;
  if (depth < 6) return null;
  return {
    x: VW / 2 + (rx / depth) * cam.focal + cam.shakeX,
    y: VH / 2 - (ry / depth) * cam.focal + cam.shakeY,
    depth, scale: cam.focal / depth,
  };
}
function poly(points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function terrainColour(h, x, z) {
  const n = hash2(Math.floor(x / 90), Math.floor(z / 90)) * 14 - 7;
  if (h < 3) return `rgb(${196 + n},${178 + n},${128 + n})`;                    // shore sand
  if (h < 90) return `rgb(${86 + n},${148 + n},${74 + n})`;                     // meadow
  if (h < 240) return `rgb(${58 + n},${118 + n},${66 + n})`;                    // pine slopes
  if (h < 580) return `rgb(${104 + n},${112 + n},${104 + n})`;                  // rock
  return `rgb(${238 + n},${244 + n},${248 + n})`;                               // snow
}
function drawSky(g) {
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, '#4f97c8'); grad.addColorStop(0.45, '#8fc3e2');
  grad.addColorStop(0.72, '#cfe8f2'); grad.addColorStop(1, '#e8f3e9');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);
  // Sun and drifting clouds, fixed to the world heading.
  const sunA = ((0.9 - g.plane.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  if (Math.abs(sunA) < 1.2) {
    const sx = VW / 2 + Math.tan(sunA) * VH * 1.05, sy = VH * 0.16;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
    glow.addColorStop(0, 'rgba(255,246,200,0.95)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 14; i++) {
    const a = hash2(i, 7) * Math.PI * 2;
    const rel = ((a - g.plane.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    if (Math.abs(rel) > 1.15) continue;
    const cx = VW / 2 + Math.tan(rel) * VH * 1.05 + Math.sin(g.t * 0.01 + i) * 18;
    const cy = VH * (0.07 + hash2(i, 11) * 0.2), w = 90 + hash2(i, 13) * 150;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.3, 0.06, 0.24], [0.32, 0.05, 0.26], [0.05, -0.1, 0.22]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * w, cy + oy * w, r * w, r * w * 0.42, 0, 0, 7); ctx.fill();
    }
  }
}
function drawTerrain(cam) {
  ctx.fillStyle = '#5d9c58'; ctx.fillRect(0, VH * 0.52, VW, VH * 0.48);
  const step = 165, range = 3300;
  const cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step;
  const cells = [];
  for (let gx = cx - range; gx < cx + range; gx += step)
    for (let gz = cz - range; gz < cz + range; gz += step) {
      const mx = gx + step / 2, mz = gz + step / 2;
      const d = Math.hypot(mx - cam.x, mz - cam.z);
      if (d > range) continue;
      cells.push({ gx, gz, d });
    }
  cells.sort((a, b) => b.d - a.d);
  for (const { gx, gz } of cells) {
    const corners = [[gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step]];
    const pts = [];
    let ok = true, hSum = 0;
    for (const [x, z] of corners) {
      const h = groundHeight(x, z); hSum += h;
      const s = project(cam, x, h, z);
      if (!s) { ok = false; break; }
      pts.push(s);
    }
    if (ok) poly(pts, terrainColour(hSum / 4, gx, gz));
  }
}
function drawLake(cam) {
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    const s = project(cam, LAKE.x + Math.cos(a) * LAKE.rx * 0.94, 1.5, LAKE.z + Math.sin(a) * LAKE.rz * 0.94);
    if (!s) return;
    pts.push(s);
  }
  poly(pts, '#3d8fc4');
  // Scoop lane: a pale strip down the middle of the lake.
  const lane = [];
  for (const [x, z] of [[LAKE.x - 430, LAKE.z - 55], [LAKE.x + 430, LAKE.z - 55], [LAKE.x + 430, LAKE.z + 55], [LAKE.x - 430, LAKE.z + 55]]) {
    const s = project(cam, x, 2.2, z);
    if (!s) return;
    lane.push(s);
  }
  poly(lane, 'rgba(170,225,250,0.55)');
}
function drawRunway(cam) {
  const dx = Math.sin(RUNWAY.heading), dz = -Math.cos(RUNWAY.heading);
  const px = -dz, pz = dx, L = RUNWAY.length / 2, W = RUNWAY.width / 2, y = 27;
  const corner = (a, b) => project(cam, RUNWAY.x + dx * a + px * b, y, RUNWAY.z + dz * a + pz * b);
  const pts = [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)];
  if (pts.some(p => !p)) return;
  poly(pts, '#4a5058');
  for (let i = -5; i <= 5; i++) {
    const a = corner(i * 52 - 14, -3), b = corner(i * 52 + 14, -3), c = corner(i * 52 + 14, 3), d = corner(i * 52 - 14, 3);
    if (a && b && c && d) poly([a, b, c, d], '#f4f7f9');
  }
}
function drawForestAndVillage(cam) {
  const items = [];
  for (const t of TREES) {
    const d = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (d < 1900) items.push({ d, t });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { t } of items) {
    const base = project(cam, t.x, t.h, t.z);
    const top = project(cam, t.x, t.h + t.s, t.z);
    if (!base || !top) continue;
    const w = Math.max(1.5, t.s * 0.34 * base.scale);
    const green = 70 + t.tone * 55;
    poly([{ x: base.x - w, y: base.y }, { x: base.x + w, y: base.y }, top], `rgb(${34 + t.tone * 26},${green},${44 + t.tone * 22})`);
  }
  for (const house of HOUSES) {
    const s = project(cam, house.x, house.h, house.z);
    if (!s || s.depth > 2200) continue;
    const w = 17 * s.scale, hgt = 12 * s.scale;
    ctx.fillStyle = house.tone > 0.5 ? '#e8ddc8' : '#d8c4a4';
    ctx.fillRect(s.x - w / 2, s.y - hgt, w, hgt);
    poly([{ x: s.x - w * 0.62, y: s.y - hgt }, { x: s.x + w * 0.62, y: s.y - hgt }, { x: s.x, y: s.y - hgt * 1.65 }], '#9c4a38');
  }
}
function drawFires(g, cam) {
  const sorted = [...g.fires].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const f of sorted) {
    const base = project(cam, f.x, f.h, f.z);
    if (!base) continue;
    const r = f.radius * base.scale;
    if (f.out) {
      ctx.fillStyle = 'rgba(52,46,42,0.75)';
      ctx.beginPath(); ctx.ellipse(base.x, base.y, r, r * 0.32, 0, 0, 7); ctx.fill();
      continue;
    }
    // Scorched ground, flame cones, smoke column.
    ctx.fillStyle = 'rgba(66,44,30,0.85)';
    ctx.beginPath(); ctx.ellipse(base.x, base.y, r * 1.05, r * 0.34, 0, 0, 7); ctx.fill();
    const strength = Math.min(1.4, f.health / 100);
    for (let i = 0; i < 16; i++) {
      const a = hash2(f.id * 31 + i, 3) * Math.PI * 2;
      const rr = hash2(i, f.id + 5) * f.radius * 0.8;
      const fx = f.x + Math.cos(a) * rr, fz = f.z + Math.sin(a) * rr;
      const fh = groundHeight(fx, fz);
      const flicker = 0.75 + 0.45 * Math.sin(g.t * 9 + i * 2.4);
      const flameH = (34 + hash2(i, 9) * 44) * strength * flicker;
      const b = project(cam, fx, fh, fz), t = project(cam, fx, fh + flameH, fz);
      if (!b || !t) continue;
      const w = Math.max(2, 13 * b.scale);
      poly([{ x: b.x - w, y: b.y }, { x: b.x + w, y: b.y }, t], i % 3 ? 'rgba(240,110,32,0.92)' : 'rgba(252,178,44,0.95)');
      const inner = project(cam, fx, fh + flameH * 0.55, fz);
      if (inner) poly([{ x: b.x - w * 0.45, y: b.y }, { x: b.x + w * 0.45, y: b.y }, inner], 'rgba(255,226,130,0.95)');
    }
    for (let i = 0; i < 7; i++) {
      const rise = ((g.t * 26 + i * 46 + f.smoke * 30) % 330);
      const s = project(cam, f.x + rise * 0.22, f.h + 60 + rise, f.z + rise * 0.08);
      if (!s) continue;
      ctx.fillStyle = `rgba(88,88,94,${0.34 * (1 - rise / 340)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, (16 + rise * 0.16) * s.scale, 0, 7); ctx.fill();
    }
    // Distance tag so the pilot can pick the next fire.
    const dist = Math.round(Math.hypot(g.plane.x - f.x, g.plane.z - f.z));
    ctx.fillStyle = '#fff'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('🔥 ' + dist + ' m', base.x, base.y - r * 0.4 - 54 * base.scale - 12);
  }
}
function drawDropsAndMarker(g, cam) {
  if (g.plane.water >= 12 && g.mode === 'fly') {
    const land = predictedLanding(g);
    const s = project(cam, land.x, groundHeight(land.x, land.z) + 3, land.z);
    if (s) {
      const r = Math.max(9, Math.min(52, 62 * s.scale));
      ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.36, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x - r * 0.5, s.y); ctx.lineTo(s.x + r * 0.5, s.y);
      ctx.moveTo(s.x, s.y - r * 0.2); ctx.lineTo(s.x, s.y + r * 0.2); ctx.stroke();
    }
  }
  for (const d of g.drops) {
    const s = project(cam, d.x, d.y, d.z);
    if (!s) continue;
    ctx.fillStyle = 'rgba(120,205,250,0.85)';
    for (let i = 0; i < 26; i++) {
      const ox = (hash2(i, 21) - 0.5) * 30 * s.scale, oy = (hash2(i, 23) - 0.5) * 16 * s.scale;
      ctx.beginPath(); ctx.arc(s.x + ox, s.y + oy, Math.max(1.4, 1.15 * s.scale), 0, 7); ctx.fill();
    }
  }
  for (const s of g.splashes) {
    const p = project(cam, s.x, s.h + 4, s.z);
    if (!p) continue;
    const r = (30 + s.t * 95) * p.scale;
    ctx.fillStyle = `rgba(150,220,252,${0.55 * (1 - s.t / 2.4)})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, 7); ctx.fill();
  }
}
// The red water bomber, built from shaded polygons in chase view.
function drawBomber(g) {
  const p = g.plane;
  const cx = VW / 2, cy = VH * 0.66;
  const s = Math.min(VW, VH) / 560;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.55);
  ctx.scale(s, s);
  // Shadow of the airframe on the ground far below is skipped; the
  // bomber itself: tail, rear fuselage, wing, engines, props, canopy.
  poly([{ x: -16, y: -58 }, { x: 16, y: -58 }, { x: 26, y: 6 }, { x: -26, y: 6 }], '#b8352a');       // fuselage
  poly([{ x: -16, y: -58 }, { x: 0, y: -58 }, { x: 0, y: 6 }, { x: -26, y: 6 }], '#d8452f');        // lit side
  poly([{ x: -118, y: -34 }, { x: 118, y: -34 }, { x: 96, y: -12 }, { x: -96, y: -12 }], '#c93a2c'); // wing
  poly([{ x: -118, y: -34 }, { x: 0, y: -34 }, { x: 0, y: -12 }, { x: -96, y: -12 }], '#e2543e');
  poly([{ x: -52, y: 26 }, { x: 52, y: 26 }, { x: 40, y: 40 }, { x: -40, y: 40 }], '#b8352a');       // tailplane
  poly([{ x: -7, y: -6 }, { x: 7, y: -6 }, { x: 5, y: 44 }, { x: -5, y: 44 }], '#8f271e');           // fin
  for (const ex of [-72, 72]) {
    ctx.fillStyle = '#7e241b';
    ctx.beginPath(); ctx.ellipse(ex, -16, 17, 13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(240,245,248,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(ex, -16, 30, 30, 0, 0, 7); ctx.stroke();                            // prop disc
    const a = p.prop + (ex > 0 ? 1.3 : 0);
    ctx.strokeStyle = 'rgba(40,44,50,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 29, -16 + Math.sin(a) * 29);
    ctx.lineTo(ex - Math.cos(a) * 29, -16 - Math.sin(a) * 29);
    ctx.stroke();
  }
  ctx.fillStyle = '#bfe6f5';                                                                          // canopy
  ctx.beginPath(); ctx.ellipse(0, -52, 15, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6f9fb';                                                                          // cheatline
  ctx.fillRect(-24, -8, 48, 6);
  if (g.scooping) {                                                                                   // scoop spray
    ctx.fillStyle = 'rgba(190,235,255,0.9)';
    for (let i = 0; i < 26; i++) {
      const ox = (Math.random() - 0.5) * 150, oy = 18 + Math.random() * 52;
      ctx.beginPath(); ctx.arc(ox, oy, 2 + Math.random() * 4, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
function drawMinimap(g) {
  const map = document.getElementById('map');
  const m = map.getContext('2d');
  const toMap = (x, z) => [84 + x / WORLD * 160, 84 + z / WORLD * 160];
  m.fillStyle = '#6fae63'; m.fillRect(0, 0, 168, 168);
  m.fillStyle = '#3d8fc4';
  const [lx, ly] = toMap(LAKE.x, LAKE.z);
  m.beginPath(); m.ellipse(lx, ly, LAKE.rx / WORLD * 160, LAKE.rz / WORLD * 160, 0, 0, 7); m.fill();
  m.fillStyle = '#e8ddc8';
  const [vx, vy] = toMap(VILLAGE.x, VILLAGE.z); m.fillRect(vx - 4, vy - 4, 8, 8);
  m.strokeStyle = '#f4f7f9'; m.lineWidth = 3;
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  m.beginPath(); m.moveTo(rx - Math.sin(RUNWAY.heading) * 13, ry + Math.cos(RUNWAY.heading) * 13);
  m.lineTo(rx + Math.sin(RUNWAY.heading) * 13, ry - Math.cos(RUNWAY.heading) * 13); m.stroke();
  for (const f of g.fires) {
    if (f.out) continue;
    const [fx, fy] = toMap(f.x, f.z);
    m.fillStyle = '#f06420'; m.beginPath(); m.arc(fx, fy, 5 + Math.sin(g.t * 6) * 1.4, 0, 7); m.fill();
    m.fillStyle = '#ffd23e'; m.beginPath(); m.arc(fx, fy, 2.4, 0, 7); m.fill();
  }
  const [px, py] = toMap(g.plane.x, g.plane.z);
  m.save(); m.translate(px, py); m.rotate(g.plane.heading);
  m.fillStyle = '#fff'; m.strokeStyle = '#b8352a'; m.lineWidth = 1.6;
  m.beginPath(); m.moveTo(0, -8); m.lineTo(5.5, 6); m.lineTo(0, 3); m.lineTo(-5.5, 6); m.closePath();
  m.fill(); m.stroke(); m.restore();
}
function render(g) {
  const cam = makeCamera(g);
  drawSky(g);
  drawTerrain(cam);
  drawLake(cam);
  drawRunway(cam);
  drawForestAndVillage(cam);
  drawFires(g, cam);
  drawDropsAndMarker(g, cam);
  drawBomber(g);
  drawMinimap(g);
}
