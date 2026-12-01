// Lanternwood — the night threat: gloom wolves. They slip out of the dark
// at dusk, hunt the lantern light, and will not cross a lit campfire's glow.
// A spear hurts them three times as much as the axe.
import { CLOCK, WOLF, WORLD } from './config.js';
import { isNight, nearestCampfire } from './world.js';
import { axeDamage, hurtPlayer } from './player.js';

export function createWolfPack() {
  return { wolves: [], spawnTimer: 2, spawnedTonight: 0, howlTimer: WOLF.howlSeconds };
}

export function updateWolves(pack, world, player, dt, rng, onHowl) {
  const night = isNight(world);
  if (night) {
    pack.howlTimer -= dt;
    if (pack.howlTimer <= 0) {
      pack.howlTimer = WOLF.howlSeconds + rng() * 8;
      if (onHowl) onHowl();
    }
    const target = WOLF.spawnPerNight + (world.day - 1) * WOLF.spawnExtraPerDay;
    pack.spawnTimer -= dt;
    if (pack.spawnedTonight < target && pack.spawnTimer <= 0) {
      pack.spawnTimer = 4 + rng() * 6;
      pack.spawnedTonight += 1;
      const angle = rng() * Math.PI * 2;
      const dist = 620 + rng() * 160;
      pack.wolves.push({
        x: player.x + Math.cos(angle) * dist,
        y: player.y + Math.sin(angle) * dist,
        health: WOLF.health,
        attackTimer: 0,
        hitFlash: 0,
        growl: rng() * 2,
      });
    }
  } else {
    pack.spawnedTonight = 0;
    pack.spawnTimer = 2;
  }

  for (const wolf of pack.wolves) {
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const { distance: fireDist } = nearestCampfire(world, wolf.x, wolf.y);
    const heldOff = fireDist < WOLF.fireKeepOut + 60;
    const speed = night ? WOLF.nightSpeed : WOLF.speed * 0.7;
    if (heldOff) {
      // Circle the firelight, snarling, but never step inside it.
      const tangent = Math.atan2(dy, dx) + Math.PI / 2;
      wolf.x += Math.cos(tangent) * speed * 0.55 * dt;
      wolf.y += Math.sin(tangent) * speed * 0.55 * dt;
    } else if (dist > 34) {
      wolf.x += (dx / dist) * speed * dt;
      wolf.y += (dy / dist) * speed * dt;
    }
    wolf.x = Math.max(20, Math.min(WORLD.width - 20, wolf.x));
    wolf.y = Math.max(20, Math.min(WORLD.height - 20, wolf.y));
    wolf.attackTimer -= dt;
    wolf.hitFlash -= dt;
    wolf.growl -= dt;
    if (dist < 44 && wolf.attackTimer <= 0) {
      wolf.attackTimer = WOLF.attackSeconds;
      hurtPlayer(player, WOLF.damage);
    }
  }
  // At dawn the pack melts back into the trees.
  if (!night) {
    for (const wolf of pack.wolves) {
      const dx = wolf.x - player.x;
      const dy = wolf.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      wolf.x += (dx / dist) * WOLF.speed * dt;
      wolf.y += (dy / dist) * WOLF.speed * dt;
    }
    pack.wolves = pack.wolves.filter((w) => Math.hypot(w.x - player.x, w.y - player.y) < 900);
  }
  pack.wolves = pack.wolves.filter((w) => w.health > 0);
}

export function strikeWolf(pack, player, aimX, aimY, range) {
  // The axe/spear swing also lands on a wolf in reach, toward the cursor.
  let best = null;
  let bestD = range;
  for (const wolf of pack.wolves) {
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < bestD) {
      const aimDx = aimX - player.x;
      const aimDy = aimY - player.y;
      const dot = (wolf.x - player.x) * aimDx + (wolf.y - player.y) * aimDy;
      if (dot >= 0 || Math.hypot(aimDx, aimDy) < 40) {
        bestD = d;
        best = wolf;
      }
    }
  }
  if (!best) return null;
  best.health -= axeDamage(player);
  best.hitFlash = 0.18;
  return best;
}

export function wolvesNear(pack, x, y, range) {
  return pack.wolves.filter((w) => Math.hypot(w.x - x, w.y - y) < range).length;
}
