// Lanternwood — the survivor: movement, the axe swing, gathering, eating
// and taking hits. The player carries the lantern, so a small pool of light
// always follows them into the dark.
import { GATHER, PLAYER, WORLD } from './config.js';
import { nearestNode } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facing: 1, // 1 right, -1 left
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    inventory: { wood: 0, stone: 0, fiber: 0, berries: 2 },
    swingTimer: 0,
    swingTarget: null,
    hurtTimer: 0,
    moving: false,
    steps: 0,
    spear: false,
    torches: 0,
  };
}

export function movePlayer(player, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (dx === 0 && dy === 0) {
    player.moving = false;
    return;
  }
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  player.x += dx * PLAYER.speed * dt;
  player.y += dy * PLAYER.speed * dt;
  player.x = Math.max(28, Math.min(WORLD.width - 28, player.x));
  player.y = Math.max(28, Math.min(WORLD.height - 28, player.y));
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  player.moving = true;
  player.steps += dt;
}

export function updatePlayerNeeds(player, dt) {
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrainPerSecond * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - PLAYER.starveDamagePerSecond * dt);
  }
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;
}

export function startSwing(player, world, aimX, aimY) {
  if (player.swingTimer > 0) return null;
  player.swingTimer = PLAYER.swingSeconds;
  const node = nearestNode(world, player.x, player.y, PLAYER.gatherRange + 30);
  if (!node) return { kind: 'air' };
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const aimDx = aimX - player.x;
  const aimDy = aimY - player.y;
  const dot = dx * aimDx + dy * aimDy;
  if (dot < 0 && Math.hypot(aimDx, aimDy) > 40) return { kind: 'air' };
  player.swingTarget = node;
  return { kind: 'hit', node };
}

export function resolveSwing(player, world) {
  const node = player.swingTarget;
  player.swingTarget = null;
  if (!node || node.hits >= node.maxHits) return null;
  node.hits += 1;
  const spent = node.hits >= node.maxHits;
  if (spent) node.regrowIn = GATHER.regrowSeconds;
  let gained = null;
  if (node.kind === 'tree') {
    player.inventory.wood += GATHER.treeWood;
    gained = { item: 'wood', amount: GATHER.treeWood };
  } else if (node.kind === 'rock') {
    player.inventory.stone += GATHER.rockStone;
    gained = { item: 'stone', amount: GATHER.rockStone };
  } else if (node.kind === 'bush') {
    player.inventory.berries += GATHER.bushBerries;
    gained = { item: 'berries', amount: GATHER.bushBerries };
  } else {
    player.inventory.fiber += GATHER.fiberYield;
    gained = { item: 'fiber', amount: GATHER.fiberYield };
  }
  return { node, spent, gained };
}

export function eatBerry(player) {
  if (player.inventory.berries <= 0) return false;
  player.inventory.berries -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + PLAYER.berryHunger);
  player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.berryHeal);
  return true;
}

export function hurtPlayer(player, amount) {
  if (player.hurtTimer > 0) return;
  player.health = Math.max(0, player.health - amount);
  player.hurtTimer = 0.6;
}

export function hasSpear(player) {
  return player.spear === true;
}

export function axeDamage(player) {
  return hasSpear(player) ? PLAYER.spearDamage : PLAYER.axeDamage;
}
