// Lanternwood — the world: a fenced emberwood clearing with trees to fell,
// stones to crack, berry bushes, fiber grass and a pond. Also owns the
// day/night clock and the weather (rain, drifting embers, night fireflies).
import { CLOCK, GATHER, WORLD } from './config.js';
import { mulberry32, pickInRange, pickInt } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const placed = [];
  const farEnough = (x, y, min) => placed.every((p) => Math.hypot(p.x - x, p.y - y) > min);

  const scatter = (kind, count, minGap) => {
    let guard = 0;
    while (nodes.filter((n) => n.kind === kind).length < count && guard++ < count * 40) {
      const x = pickInRange(rng, 90, WORLD.width - 90);
      const y = pickInRange(rng, 90, WORLD.height - 90);
      const pondD = Math.hypot(x - WORLD.pondX, y - WORLD.pondY);
      if (pondD < WORLD.pondRadius + 60) continue;
      if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 130) continue;
      if (!farEnough(x, y, minGap)) continue;
      placed.push({ x, y });
      nodes.push(makeNode(kind, x, y, rng));
    }
  };

  scatter('tree', WORLD.trees, 70);
  scatter('rock', WORLD.rocks, 80);
  scatter('bush', WORLD.bushes, 70);
  scatter('fiber', WORLD.fiberTufts, 55);

  return {
    seed,
    nodes,
    campfires: [],
    timeOfDay: 0.12, // mid-morning on day 1
    day: CLOCK.startDay,
    weather: 'clear', // clear | rain
    weatherTimer: pickInRange(rng, 25, 60),
    embers: [],
    rainDrops: [],
    fireflies: [],
  };
}

export function makeNode(kind, x, y, rng) {
  const base = { kind, x, y, hits: 0, regrowIn: 0, sway: rng() * Math.PI * 2, size: 1 };
  if (kind === 'tree') return { ...base, maxHits: GATHER.treeHits, size: pickInRange(rng, 0.85, 1.25) };
  if (kind === 'rock') return { ...base, maxHits: GATHER.rockHits, size: pickInRange(rng, 0.8, 1.3) };
  if (kind === 'bush') return { ...base, maxHits: GATHER.bushHits, size: pickInRange(rng, 0.9, 1.2) };
  return { ...base, maxHits: GATHER.fiberHits, size: pickInRange(rng, 0.8, 1.2) };
}

export function isNight(world) {
  return world.timeOfDay >= CLOCK.duskAt && world.timeOfDay < CLOCK.nightEndsAt;
}

export function daylight(world) {
  // 1 in full day, 0 in deep night, smooth at dawn and dusk.
  const t = world.timeOfDay;
  if (t < CLOCK.duskAt) return 1;
  if (t < CLOCK.duskAt + 0.06) return 1 - (t - CLOCK.duskAt) / 0.06;
  if (t < CLOCK.nightEndsAt - 0.04) return 0;
  if (t < CLOCK.nightEndsAt) return (t - (CLOCK.nightEndsAt - 0.04)) / 0.04;
  return 1;
}

export function timeLabel(world) {
  const hours = 6 + world.timeOfDay * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function advanceWorld(world, dt, rng) {
  const before = world.timeOfDay;
  world.timeOfDay += dt / CLOCK.dayLengthSeconds;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
  }
  // Dawn breaks: regrow a few spent nodes overnight.
  if (before < CLOCK.nightEndsAt && world.timeOfDay >= CLOCK.nightEndsAt) {
    for (const n of world.nodes) {
      if (n.regrowIn > 0 && rng() < 0.5) n.regrowIn = 0;
    }
  }
  for (const n of world.nodes) {
    if (n.regrowIn > 0) {
      n.regrowIn -= dt;
      if (n.regrowIn <= 0) n.hits = 0;
    }
  }
  // Weather drifts: rain comes and goes, embers always float.
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weather = world.weather === 'clear' && rng() < 0.45 ? 'rain' : 'clear';
    world.weatherTimer = pickInRange(rng, 20, 55);
  }
  if (world.embers.length < 26 && rng() < dt * 6) {
    world.embers.push({ x: pickInRange(rng, 0, WORLD.width), y: pickInRange(rng, 0, WORLD.height), vy: pickInRange(rng, -14, -6), vx: pickInRange(rng, -8, 8), life: pickInRange(rng, 3, 7) });
  }
  for (const e of world.embers) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.life -= dt;
  }
  world.embers = world.embers.filter((e) => e.life > 0);
  if (world.weather === 'rain' && world.rainDrops.length < 90) {
    for (let i = 0; i < 4; i++) {
      world.rainDrops.push({ x: pickInRange(rng, 0, WORLD.width), y: pickInRange(rng, 0, WORLD.height), vy: pickInRange(rng, 520, 700) });
    }
  }
  for (const d of world.rainDrops) d.y += d.vy * dt;
  world.rainDrops = world.rainDrops.filter((d) => d.y < WORLD.height + 20);
  if (isNight(world) && world.fireflies.length < 30 && rng() < dt * 8) {
    world.fireflies.push({ x: pickInRange(rng, 0, WORLD.width), y: pickInRange(rng, 0, WORLD.height), phase: rng() * Math.PI * 2 });
  }
  for (const f of world.fireflies) f.phase += dt * 2;
  if (!isNight(world)) world.fireflies = [];
}

export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.hits >= n.maxHits) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function nearestCampfire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const c of world.campfires) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return { campfire: best, distance: bestD };
}
