// Lanternwood — the game loop and state machine. Title, playing, won and
// dead; the clock, the wolves and the player's needs all tick here, and the
// canvas is painted every frame.
import { CLOCK, PLAYER, WORLD } from './config.js';
import { mulberry32 } from './random.js';
import { advanceWorld, createWorld, isNight } from './world.js';
import { createPlayer, eatBerry, movePlayer, resolveSwing, startSwing, updatePlayerNeeds } from './player.js';
import { createWolfPack, strikeWolf, updateWolves } from './creatures.js';
import { craftItem, placeCampfire } from './crafting.js';
import { createAudio, sfx, startWind, unlockAudio } from './audio.js';
import { bindInput, createInput } from './input.js';
import { drawGame } from './render.js';
import { applyShot, parseShotQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const seed = 20261130;
const rng = mulberry32(seed);

const game = {
  state: 'title', // title | playing | won | dead
  time: 0,
  world: createWorld(seed),
  player: createPlayer(),
  pack: createWolfPack(),
  input: createInput(),
  audio: createAudio(),
  toasts: [],
  stats: { wood: 0, stone: 0, berries: 0, wolvesBeaten: 0 },
  placingCampfire: false,
  shotReady: false,
  nightWindOn: false,
};

function toast(text) {
  game.toasts.push({ text, life: 4 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function resetGame() {
  game.world = createWorld(seed + game.world.day);
  game.player = createPlayer();
  game.pack = createWolfPack();
  game.toasts = [];
  game.stats = { wood: 0, stone: 0, berries: 0, wolvesBeaten: 0 };
  game.placingCampfire = false;
  game.state = 'playing';
  toast('Day 1 — gather wood and stone before dusk.');
}

function screenToWorld(sx, sy) {
  const camX = Math.max(0, Math.min(WORLD.width - 1280, game.player.x - 640));
  const camY = Math.max(0, Math.min(WORLD.height - 720, game.player.y - 360));
  return { x: sx + camX, y: sy + camY };
}

function swingAt(sx, sy) {
  const target = screenToWorld(sx, sy);
  const started = startSwing(game.player, game.world, target.x, target.y);
  if (!started) return;
  if (started.kind === 'hit') {
    sfx.chop(game.audio);
  }
  const wolf = strikeWolf(game.pack, game.player, target.x, target.y, PLAYER.gatherRange + 40);
  if (wolf) {
    sfx.wolfHit(game.audio);
    if (wolf.health <= 0) {
      game.stats.wolvesBeaten += 1;
      toast('Wolf driven off!');
    }
  }
}

bindInput(game.input, canvas, {
  onEat() {
    if (game.state !== 'playing') return;
    unlockAudio(game.audio);
    if (eatBerry(game.player)) {
      sfx.eat(game.audio);
      toast('Ate a berry. Hunger restored.');
    } else {
      toast('No berries — pick some from a bush.');
    }
  },
  onCraft(recipeId) {
    if (game.state !== 'playing') return;
    unlockAudio(game.audio);
    const result = craftItem(game, recipeId);
    if (result.ok && result.placing) {
      toast('Click the ground to place your campfire.');
    } else if (result.ok) {
      sfx.craft(game.audio);
      toast(`Crafted a ${result.recipe.label}.`);
      if (recipeId === 'campfire') sfx.fire(game.audio);
    } else if (result.reason === 'already forged') {
      toast('You already carry a spear.');
    } else {
      toast('Not enough materials yet.');
    }
  },
  onMute() {
    game.audio.muted = !game.audio.muted;
    toast(game.audio.muted ? 'Sound off.' : 'Sound on.');
  },
  onConfirm() {
    unlockAudio(game.audio);
    if (game.state === 'title' || game.state === 'dead' || game.state === 'won') resetGame();
  },
  onCancel() {
    if (game.placingCampfire) {
      game.placingCampfire = false;
      toast('Campfire placement cancelled.');
    }
  },
  onClick(sx, sy) {
    if (game.state !== 'playing') return;
    unlockAudio(game.audio);
    if (game.placingCampfire) {
      const spot = screenToWorld(sx, sy);
      placeCampfire(game, spot.x, spot.y);
      sfx.fire(game.audio);
      toast('Campfire lit — the dark keeps its distance.');
      return;
    }
    swingAt(sx, sy);
  },
});

function update(dt) {
  game.time += dt;
  if (game.state !== 'playing') return;
  const { world, player, pack } = game;

  movePlayer(player, game.input, dt);
  updatePlayerNeeds(player, dt);
  advanceWorld(world, dt, rng);
  updateWolves(pack, world, player, dt, rng, () => {
    sfx.howl(game.audio);
    toast('A howl in the dark…');
  });

  // Holding the mouse swings again and again.
  if (game.input.mouseDown && !game.placingCampfire) {
    const target = screenToWorld(game.input.mouseX, game.input.mouseY);
    const started = startSwing(player, world, target.x, target.y);
    if (started && started.kind === 'hit') sfx.chop(game.audio);
    const wolf = strikeWolf(pack, player, target.x, target.y, PLAYER.gatherRange + 40);
    if (wolf) {
      sfx.wolfHit(game.audio);
      if (wolf.health <= 0) {
        game.stats.wolvesBeaten += 1;
        toast('Wolf driven off!');
      }
    }
  }

  // A swing lands part-way through its arc.
  if (player.swingTimer > 0 && player.swingTimer < 0.2 && player.swingTarget) {
    const done = resolveSwing(player, world);
    if (done) {
      sfx.pickup(game.audio);
      game.stats[done.gained.item] = (game.stats[done.gained.item] ?? 0) + done.gained.amount;
      toast(`+${done.gained.amount} ${done.gained.item}${done.spent ? ' — node spent, it regrows overnight' : ''}`);
    }
  }

  // Night wind bed fades in and out with the dark.
  const night = isNight(world);
  if (night && !game.nightWindOn) {
    startWind(game.audio, true);
    game.nightWindOn = true;
  } else if (!night && game.nightWindOn) {
    startWind(game.audio, false);
    game.nightWindOn = false;
  }

  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  if (player.health <= 0) {
    game.state = 'dead';
    sfx.lose(game.audio);
    return;
  }
  if (world.day > CLOCK.daysToWin) {
    game.state = 'won';
    sfx.win(game.audio);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, game);
  requestAnimationFrame(frame);
}

// Staged screenshot? The shot query presets a live moment and flags readiness.
const { shot, seed: shotSeed } = parseShotQuery(window.location.search);
if (shot) {
  game.state = 'playing';
  applyShot(game, shot, shotSeed);
}
window.__game = game;
window.__shotReady = false;
requestAnimationFrame(frame);
