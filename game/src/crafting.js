// Lanternwood — inventory and crafting. Wood, stone, fiber and berries are
// gathered in the clearing; a campfire, a torch and a spear are what they
// become. The campfire is placed on the ground and keeps the night at bay.
import { CRAFT } from './config.js';

export const RECIPES = [
  { id: 'campfire', ...CRAFT.campfire, cost: { wood: CRAFT.campfire.wood, stone: CRAFT.campfire.stone } },
  { id: 'torch', ...CRAFT.torch, cost: { wood: CRAFT.torch.wood, fiber: CRAFT.torch.fiber } },
  { id: 'spear', ...CRAFT.spear, cost: { wood: CRAFT.spear.wood, stone: CRAFT.spear.stone } },
];

export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([item, amount]) => (inventory[item] ?? 0) >= amount);
}

export function craftItem(game, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'no such recipe' };
  const { player, world } = game;
  if (recipeId === 'spear' && player.spear) return { ok: false, reason: 'already forged' };
  if (!canAfford(player.inventory, recipe)) return { ok: false, reason: 'not enough materials' };
  for (const [item, amount] of Object.entries(recipe.cost)) player.inventory[item] -= amount;
  if (recipeId === 'campfire') {
    game.placingCampfire = true;
    return { ok: true, placing: true, recipe };
  }
  if (recipeId === 'torch') {
    player.torches += 1;
    return { ok: true, recipe };
  }
  player.spear = true;
  return { ok: true, recipe };
}

export function placeCampfire(game, x, y) {
  const { world } = game;
  const fire = { x, y, lit: true, flicker: Math.random() * Math.PI * 2 };
  world.campfires.push(fire);
  game.placingCampfire = false;
  return fire;
}

export function lightRadius(game) {
  // The lantern always gives a little light; each torch widens it.
  const base = 130 + game.player.torches * CRAFT.torch.lightRadius * 0.5;
  return base;
}

export function inventoryCounts(player) {
  return [
    { item: 'wood', count: player.inventory.wood },
    { item: 'stone', count: player.inventory.stone },
    { item: 'fiber', count: player.inventory.fiber },
    { item: 'berries', count: player.inventory.berries },
  ];
}
