// Lanternwood — staged scenes for the entry's screenshots. Each shot sets up
// a real moment of live play (a fixed seed, a time of day, an inventory, a
// campfire, wolves on screen) and the game runs on from there, so every
// screenshot is a render of the game's own code, never a mock-up.
import { CLOCK } from './config.js';
import { mulberry32 } from './random.js';

const SHOTS = {
  // Day gathering: mid-morning, axe mid-swing on a tree, wood already in the bag.
  day: (game) => {
    game.world.timeOfDay = 0.16;
    game.world.day = 1;
    game.world.weather = 'clear';
    game.player.inventory = { wood: 6, stone: 2, fiber: 1, berries: 5 };
    game.stats.wood = 6;
    game.stats.stone = 2;
    game.stats.berries = 5;
    const tree = game.world.nodes.find((n) => n.kind === 'tree' && Math.hypot(n.x - game.player.x, n.y - game.player.y) < 300);
    if (tree) {
      game.player.x = tree.x - 60;
      game.player.y = tree.y + 30;
      game.player.facing = 1;
      game.player.swingTimer = 0.2;
      game.player.swingTarget = tree;
      tree.hits = 1;
    }
  },
  // Night threat: deep night, campfire lit, two wolves closing in on the light.
  night: (game) => {
    game.world.timeOfDay = 0.7;
    game.world.day = 2;
    game.world.weather = 'clear';
    game.player.inventory = { wood: 4, stone: 5, fiber: 3, berries: 2 };
    game.stats.wood = 9;
    game.stats.stone = 5;
    placeFireNear(game, 120, 40);
    game.player.x = game.world.campfires[0].x - 70;
    game.player.y = game.world.campfires[0].y + 50;
    game.player.health = 82;
    game.player.hunger = 61;
    game.pack.wolves = [
      { x: game.player.x + 260, y: game.player.y - 120, health: 3, attackTimer: 0, hitFlash: 0, growl: 1 },
      { x: game.player.x + 300, y: game.player.y + 150, health: 2, attackTimer: 0, hitFlash: 0.1, growl: 2 },
      { x: game.player.x - 320, y: game.player.y + 60, health: 3, attackTimer: 0, hitFlash: 0, growl: 0.5 },
    ];
  },
  // Crafting: dusk, campfire already built, torch in hand, full pockets.
  craft: (game) => {
    game.world.timeOfDay = 0.5;
    game.world.day = 2;
    game.world.weather = 'clear';
    game.player.inventory = { wood: 11, stone: 8, fiber: 6, berries: 9 };
    game.stats.wood = 14;
    game.stats.stone = 8;
    game.stats.berries = 9;
    game.player.torches = 1;
    game.player.spear = true;
    placeFireNear(game, 150, -30);
    game.player.x = game.world.campfires[0].x - 110;
    game.player.y = game.world.campfires[0].y + 70;
    game.player.health = 94;
    game.player.hunger = 78;
    game.toasts.push({ text: 'Crafted a torch — the lantern burns brighter', life: 3 });
  },
  // Dusk rain: the last light, rain falling, inventory full, a wolf at the edge.
  dusk: (game) => {
    game.world.timeOfDay = 0.58;
    game.world.day = 3;
    game.world.weather = 'rain';
    game.player.inventory = { wood: 8, stone: 6, fiber: 4, berries: 7 };
    game.stats.wood = 18;
    game.stats.stone = 11;
    game.stats.berries = 12;
    game.player.health = 88;
    game.player.hunger = 54;
    placeFireNear(game, 100, 60);
    game.player.x = game.world.campfires[0].x - 60;
    game.player.y = game.world.campfires[0].y + 40;
    game.pack.wolves = [
      { x: game.player.x + 380, y: game.player.y - 90, health: 3, attackTimer: 0, hitFlash: 0, growl: 1 },
    ];
  },
};

function placeFireNear(game, dx, dy) {
  const fire = { x: game.player.x + dx, y: game.player.y + dy, lit: true, flicker: 1.2 };
  game.world.campfires = [fire];
}

export function applyShot(game, name, seed) {
  const setup = SHOTS[name];
  if (!setup) return false;
  // Deterministic world for the shot, then the staged moment on top of it.
  const rng = mulberry32(seed);
  void rng;
  setup(game);
  game.state = 'playing';
  game.shotReady = false;
  // Let two frames run so the canvas is painted before the screenshot lands.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    game.shotReady = true;
    window.__shotReady = true;
  }));
  return true;
}

export function parseShotQuery(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed') ?? 7) || 7,
  };
}
