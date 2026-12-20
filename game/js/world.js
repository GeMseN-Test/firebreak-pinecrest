// Pinecrest Valley: terrain heightfield, lake, forest, fires, runway.
'use strict';
const WORLD = 4200;                 // valley is WORLD x WORLD metres
const LAKE = { x: -650, z: 250, rx: 620, rz: 430 };
const RUNWAY = { x: 1150, z: -1250, heading: 0.5, length: 620, width: 46 };

function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// Height of the ground at a point. A bowl valley: flat floor, lake
// basin carved out, pine ridges rising to snowy peaks at the rim.
function groundHeight(x, z) {
  const d = Math.hypot(x, z) / (WORLD * 0.5);
  let h = Math.pow(Math.max(0, d - 0.38), 2.1) * 980;
  h += smoothNoise(x / 520, z / 520) * 130 * Math.min(1, d + 0.25);
  h += smoothNoise(x / 150, z / 150) * 22;
  const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  if (ld < 1.35) h = h * Math.min(1, Math.max(0, (ld - 0.82) / 0.53)) - (ld < 0.9 ? 7 : 0);
  const rd = Math.hypot(x - RUNWAY.x, z - RUNWAY.z);
  if (rd < 460) h = h * Math.min(1, Math.max(0, (rd - 240) / 220)) + 26 * Math.min(1, Math.max(0, (460 - rd) / 220));
  return h;
}
function overLake(x, z) {
  return Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 0.92;
}
// Pine forest: fixed seed so every sortie flies the same valley.
const TREES = [];
(function plantForest() {
  let seed = 987654321;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 2600; i++) {
    const x = (rnd() - 0.5) * WORLD * 0.96, z = (rnd() - 0.5) * WORLD * 0.96;
    const h = groundHeight(x, z);
    if (h < 4 || h > 430 || overLake(x, z)) continue;
    if (Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 330) continue;
    TREES.push({ x, z, h, s: 13 + rnd() * 15, tone: rnd() });
  }
})();
// Six fires. Each has a health pool; water drops drain it, time feeds it.
function makeFires() {
  const spots = [
    [420, -260], [980, 420], [-150, -980], [1350, -350], [-1250, -620], [180, 1180],
  ];
  return spots.map(([x, z], i) => ({
    id: i, x, z, h: groundHeight(x, z),
    health: 100, radius: 85 + (i % 3) * 22, out: false, smoke: Math.random() * 9,
  }));
}
const VILLAGE = { x: 760, z: -760 };
const HOUSES = [];
(function buildVillage() {
  let seed = 13579;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const x = VILLAGE.x + (rnd() - 0.5) * 420, z = VILLAGE.z + (rnd() - 0.5) * 420;
    HOUSES.push({ x, z, h: groundHeight(x, z), rot: rnd() * Math.PI, tone: rnd() });
  }
})();
