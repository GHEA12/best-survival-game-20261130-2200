// Lanternwood — everything the eye sees: the clearing, the survivor, the
// wolves, the day/night light, and the HUD in the same hand-drawn art.
// The canvas is 1280x720; the camera follows the player.
import { CLOCK, COLORS, CRAFT, PLAYER, WOLF, WORLD } from './config.js';
import { daylight, isNight, timeLabel } from './world.js';
import { RECIPES, canAfford, inventoryCounts } from './crafting.js';
import { wolvesNear } from './creatures.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export function drawGame(ctx, game) {
  const { world, player, pack } = game;
  const camX = clamp(player.x - VIEW_W / 2, 0, WORLD.width - VIEW_W);
  const camY = clamp(player.y - VIEW_H / 2, 0, WORLD.height - VIEW_H);
  const light = daylight(world);
  drawGround(ctx, world, camX, camY, light);
  drawPond(ctx, world, camX, camY, light);
  drawNodes(ctx, world, camX, camY, light, false);
  drawCampfires(ctx, world, camX, camY, light);
  drawWolves(ctx, pack, camX, camY, light, player);
  drawPlayer(ctx, player, camX, camY, light, game.time);
  drawNodes(ctx, world, camX, camY, light, true);
  drawParticles(ctx, world, camX, camY);
  drawNightOverlay(ctx, world, player, camX, camY, light, game);
  drawHud(ctx, game);
  if (game.placingCampfire) drawPlacementHint(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'dead') drawEndScreen(ctx, game, false);
  if (game.state === 'won') drawEndScreen(ctx, game, true);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function shade(hex, light) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * light + 12 * (1 - light));
  const g = Math.round(((n >> 8) & 255) * light + 16 * (1 - light));
  const b = Math.round((n & 255) * light + 30 * (1 - light));
  return `rgb(${r},${g},${b})`;
}

function drawGround(ctx, world, camX, camY, light) {
  ctx.fillStyle = shade(COLORS.grassDay, 0.25 + light * 0.75);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown grass tufts and dirt patches for texture.
  ctx.save();
  ctx.translate(-camX, -camY);
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 137.5) % WORLD.width);
    const gy = ((i * 89.3) % WORLD.height);
    ctx.fillStyle = i % 3 === 0 ? shade('#5d8f45', 0.25 + light * 0.75) : shade('#79ad5c', 0.25 + light * 0.75);
    ctx.fillRect(gx, gy, 5, 9);
  }
  for (let i = 0; i < 40; i++) {
    const px = ((i * 421.7) % WORLD.width);
    const py = ((i * 317.1) % WORLD.height);
    ctx.fillStyle = shade(COLORS.dirt, 0.3 + light * 0.7);
    ctx.beginPath();
    ctx.ellipse(px, py, 34 + (i % 5) * 8, 18 + (i % 3) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPond(ctx, world, camX, camY, light) {
  ctx.save();
  ctx.translate(-camX, -camY);
  ctx.fillStyle = shade(COLORS.water, 0.3 + light * 0.7);
  ctx.beginPath();
  ctx.ellipse(WORLD.pondX, WORLD.pondY, WORLD.pondRadius, WORLD.pondRadius * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade('#7fb8d8', 0.3 + light * 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(WORLD.pondX, WORLD.pondY, WORLD.pondRadius - 12, WORLD.pondRadius * 0.62 - 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNodes(ctx, world, camX, camY, light, tops) {
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const n of world.nodes) {
    if (n.hits >= n.maxHits) continue;
    const s = n.size;
    if (n.kind === 'tree') {
      if (!tops) {
        ctx.fillStyle = shade('#6b4a2c', 0.3 + light * 0.7);
        ctx.fillRect(n.x - 5 * s, n.y - 6, 10 * s, 22);
      } else {
        const sway = Math.sin(world.timeOfDay * 40 + n.sway) * 3;
        ctx.fillStyle = shade('#2f6b2f', 0.3 + light * 0.7);
        ctx.beginPath();
        ctx.moveTo(n.x + sway - 30 * s, n.y - 8);
        ctx.lineTo(n.x + sway, n.y - 78 * s);
        ctx.lineTo(n.x + sway + 30 * s, n.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = shade('#3f8a3a', 0.3 + light * 0.7);
        ctx.beginPath();
        ctx.moveTo(n.x + sway - 21 * s, n.y - 34);
        ctx.lineTo(n.x + sway, n.y - 92 * s);
        ctx.lineTo(n.x + sway + 21 * s, n.y - 34);
        ctx.closePath();
        ctx.fill();
      }
    } else if (n.kind === 'rock' && !tops) {
      ctx.fillStyle = shade('#8d8d96', 0.3 + light * 0.7);
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, 24 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade('#a9a9b2', 0.3 + light * 0.7);
      ctx.beginPath();
      ctx.ellipse(n.x - 5 * s, n.y - 5 * s, 13 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'bush' && !tops) {
      ctx.fillStyle = shade('#3c7a35', 0.3 + light * 0.7);
      ctx.beginPath();
      ctx.arc(n.x - 12 * s, n.y, 14 * s, 0, Math.PI * 2);
      ctx.arc(n.x + 12 * s, n.y, 14 * s, 0, Math.PI * 2);
      ctx.arc(n.x, n.y - 10 * s, 15 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d94f6a';
      for (let i = 0; i < 5; i++) {
        const bx = n.x + Math.cos(i * 1.7) * 13 * s;
        const by = n.y - 4 + Math.sin(i * 2.3) * 8 * s;
        ctx.beginPath();
        ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'fiber' && !tops) {
      ctx.strokeStyle = shade('#c9a86a', 0.3 + light * 0.7);
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(n.x + i * 5 * s, n.y + 4);
        ctx.quadraticCurveTo(n.x + i * 7 * s, n.y - 12 * s, n.x + i * 9 * s, n.y - 18 * s);
        ctx.stroke();
      }
    }
    if (!tops && n.hits > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${n.maxHits - n.hits} left`, n.x, n.y - 26);
    }
  }
  ctx.restore();
}

function drawCampfires(ctx, world, camX, camY, light) {
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const c of world.campfires) {
    const flick = Math.sin(c.flicker + performance.now() / 130) * 4;
    ctx.fillStyle = '#5d5d66';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(c.x - 16, c.y + 2);
    ctx.lineTo(c.x + 16, c.y + 8);
    ctx.moveTo(c.x + 16, c.y + 2);
    ctx.lineTo(c.x - 16, c.y + 8);
    ctx.stroke();
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(c.x - 10, c.y + 4);
    ctx.quadraticCurveTo(c.x - 6, c.y - 26 - flick, c.x, c.y - 34 - flick);
    ctx.quadraticCurveTo(c.x + 6, c.y - 26 - flick, c.x + 10, c.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(c.x - 5, c.y + 4);
    ctx.quadraticCurveTo(c.x, c.y - 18 - flick, c.x + 5, c.y + 4);
    ctx.closePath();
    ctx.fill();
    void light;
  }
  ctx.restore();
}

function drawWolves(ctx, pack, camX, camY, light, player) {
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const w of pack.wolves) {
    const dir = player.x >= w.x ? 1 : -1;
    ctx.fillStyle = w.hitFlash > 0 ? '#8a8fa8' : shade('#23283a', 0.25 + light * 0.75);
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x + dir * 18, w.y - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 14, w.y - 16);
    ctx.lineTo(w.x + dir * 10, w.y - 26);
    ctx.lineTo(w.x + dir * 20, w.y - 17);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 24, w.y - 16);
    ctx.lineTo(w.x + dir * 26, w.y - 26);
    ctx.lineTo(w.x + dir * 30, w.y - 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5d3a';
    ctx.beginPath();
    ctx.arc(w.x + dir * 21, w.y - 10, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = w.hitFlash > 0 ? '#8a8fa8' : shade('#23283a', 0.25 + light * 0.75);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 20, w.y - 2);
    ctx.quadraticCurveTo(w.x - dir * 32, w.y - 10, w.x - dir * 34, w.y - 18);
    ctx.stroke();
    // Health pips above a hurt wolf.
    if (w.health < WOLF.health) {
      ctx.fillStyle = '#ff5d3a';
      for (let i = 0; i < w.health; i++) ctx.fillRect(w.x - 12 + i * 9, w.y - 36, 7, 4);
    }
  }
  ctx.restore();
}

function drawPlayer(ctx, player, camX, camY, light, time) {
  const x = player.x - camX;
  const y = player.y - camY;
  const bob = player.moving ? Math.sin(player.steps * 14) * 2.5 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  if (player.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = shade('#c96a2e', 0.3 + light * 0.7);
  ctx.beginPath();
  ctx.moveTo(-12, 12);
  ctx.quadraticCurveTo(-14, -8, 0, -12);
  ctx.quadraticCurveTo(14, -8, 12, 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = shade('#e8b06a', 0.3 + light * 0.7);
  ctx.beginPath();
  ctx.arc(0, -16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade('#a34d1d', 0.3 + light * 0.7);
  ctx.beginPath();
  ctx.arc(0, -18, 11, Math.PI, 0);
  ctx.fill();
  // Lantern in hand, swinging gently.
  const swing = Math.sin(time * 2.2) * 3;
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.facing * 10, 2);
  ctx.lineTo(player.facing * 20, 8 + swing);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(player.facing * 20, 12 + swing, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(player.facing * 20, 12 + swing, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  // Axe or spear on the other side.
  const armX = -player.facing * 12;
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(armX, 0);
  ctx.lineTo(armX - player.facing * 6, -14);
  ctx.stroke();
  if (player.spear) {
    ctx.strokeStyle = '#c9c9c9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(armX - player.facing * 6, -14);
    ctx.lineTo(armX - player.facing * 12, -24);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#9aa0ab';
    ctx.beginPath();
    ctx.arc(armX - player.facing * 8, -15, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, world, camX, camY) {
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const e of world.embers) {
    ctx.fillStyle = `rgba(255,${140 + Math.floor(e.life * 10)},60,${Math.min(1, e.life / 2)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,240,0.5)';
    ctx.lineWidth = 1.5;
    for (const d of world.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 4, d.y + 16);
      ctx.stroke();
    }
  }
  for (const f of world.fireflies) {
    const glow = 0.4 + 0.6 * Math.abs(Math.sin(f.phase));
    ctx.fillStyle = `rgba(190,255,120,${glow})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const nightCanvas = document.createElement('canvas');
nightCanvas.width = VIEW_W;
nightCanvas.height = VIEW_H;

function drawNightOverlay(ctx, world, player, camX, camY, light, game) {
  const night = 1 - light;
  if (night <= 0.02 && world.campfires.length === 0) return;
  ctx.save();
  const overlay = nightCanvas;
  const octx = overlay.getContext('2d');
  octx.clearRect(0, 0, VIEW_W, VIEW_H);
  octx.fillStyle = `rgba(8,12,30,${0.72 * night})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const px = player.x - camX;
  const py = player.y - camY;
  const radius = 130 + player.torches * 60;
  const grad = octx.createRadialGradient(px, py, 20, px, py, radius);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0.75)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = grad;
  octx.beginPath();
  octx.arc(px, py, radius, 0, Math.PI * 2);
  octx.fill();
  for (const c of world.campfires) {
    const cx = c.x - camX;
    const cy = c.y - camY;
    const flick = Math.sin(c.flicker + performance.now() / 150) * 14;
    const fr = CRAFT.campfire.lightRadius + flick;
    const fgrad = octx.createRadialGradient(cx, cy, 10, cx, cy, fr);
    fgrad.addColorStop(0, 'rgba(0,0,0,1)');
    fgrad.addColorStop(0.75, 'rgba(0,0,0,0.8)');
    fgrad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = fgrad;
    octx.beginPath();
    octx.arc(cx, cy, fr, 0, Math.PI * 2);
    octx.fill();
  }
  ctx.drawImage(overlay, 0, 0);
  ctx.restore();
  void game;
}

function drawHud(ctx, game) {
  const { player, world, pack } = game;
  ctx.save();
  // Top-left panel: health, hunger, day and clock.
  panel(ctx, 14, 12, 268, 108, 'rgba(20,26,20,0.72)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('LANTERNWOOD', 28, 36);
  bar(ctx, 28, 46, 220, 13, player.health / PLAYER.maxHealth, '#e84a3a', '#3a1410');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`HEALTH ${Math.ceil(player.health)}`, 30, 56);
  bar(ctx, 28, 66, 220, 13, player.hunger / PLAYER.maxHunger, '#f2a541', '#3a2a10');
  ctx.fillText(`HUNGER ${Math.ceil(player.hunger)}`, 30, 76);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 14px sans-serif';
  const night = isNight(world);
  ctx.fillText(`Day ${world.day} of ${CLOCK.daysToWin}  ·  ${timeLabel(world)}  ·  ${night ? 'NIGHT — wolves hunt' : 'DAY — gather'}`, 28, 104);
  if (world.weather === 'rain') {
    ctx.fillStyle = '#9fc8e8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Rain — the fire burns low', 28, 158);
  }
  // Objective line under the panel.
  ctx.fillStyle = 'rgba(255,233,184,0.95)';
  ctx.font = '13px sans-serif';
  ctx.fillText(objectiveText(game), 28, 140);
  // Inventory bar, bottom centre.
  const items = inventoryCounts(player);
  const bw = 74;
  const totalW = items.length * bw + 14;
  const bx = (VIEW_W - totalW) / 2;
  const by = VIEW_H - 62;
  panel(ctx, bx, by, totalW, 50, 'rgba(20,26,20,0.72)');
  items.forEach((entry, i) => {
    const x = bx + 8 + i * bw;
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    drawItemIcon(ctx, entry.item, x + bw / 2, by + 20);
    ctx.fillText(`${itemLabel(entry.item)} ${entry.count}`, x + bw / 2, by + 42);
  });
  if (player.spear) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPEAR READY', VIEW_W / 2, by - 8);
  }
  // Crafting panel, right side.
  const cw = 218;
  const ch = 34 + RECIPES.length * 52;
  panel(ctx, VIEW_W - cw - 14, 12, cw, ch, 'rgba(20,26,20,0.72)');
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT  (keys 1-3)', VIEW_W - cw + 2, 34);
  RECIPES.forEach((recipe, i) => {
    const y = 48 + i * 52;
    const ok = canAfford(player.inventory, recipe);
    const owned = recipe.id === 'spear' && player.spear;
    ctx.fillStyle = owned ? '#9aa0ab' : ok ? '#bfe8a8' : '#d98a7a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`[${recipe.key}] ${recipe.label}`, VIEW_W - cw + 2, y);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '12px sans-serif';
    ctx.fillText(costText(recipe), VIEW_W - cw + 2, y + 16);
    ctx.fillStyle = '#c9c9c9';
    ctx.font = '11px sans-serif';
    ctx.fillText(owned ? 'forged already' : recipe.desc, VIEW_W - cw + 2, y + 31);
  });
  // Wolf warning.
  const near = wolvesNear(pack, player.x, player.y, 420);
  if (near > 0) {
    ctx.fillStyle = '#ff5d3a';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${near} gloom ${near === 1 ? 'wolf' : 'wolves'} closing in!`, VIEW_W / 2, 170);
  }
  // Toasts.
  ctx.textAlign = 'center';
  game.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(toast.text, VIEW_W / 2, 200 + i * 22);
  });
  ctx.globalAlpha = 1;
  // Controls hint, bottom left.
  ctx.fillStyle = 'rgba(255,233,184,0.8)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · click to chop / fight · E eat berry · M mute', 16, VIEW_H - 14);
  ctx.restore();
}

function objectiveText(game) {
  const { world, player } = game;
  if (game.state === 'won') return 'You survived the emberwood.';
  if (world.day >= CLOCK.daysToWin && !isNight(world)) return 'Last dawn — hold on until sunrise!';
  if (isNight(world)) {
    return world.campfires.length > 0 ? 'Night: stay near your campfire.' : 'Night: build a campfire (key 1) or keep moving!';
  }
  if (player.inventory.wood < 5 || player.inventory.stone < 3) return 'Gather wood and stone for a campfire before dusk.';
  return 'You have campfire materials — craft one with key 1.';
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,184,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * frac), h, 6);
  ctx.fill();
}

function costText(recipe) {
  return Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
}

function itemLabel(item) {
  return { wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berries: 'Berries' }[item] ?? item;
}

function drawItemIcon(ctx, item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'wood') {
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(-8, -4, 16, 8);
    ctx.fillStyle = '#a8763e';
    ctx.beginPath();
    ctx.arc(8, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9aa0ab';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4, 5);
      ctx.lineTo(i * 6, -6);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#d94f6a';
    ctx.beginPath();
    ctx.arc(-3, 0, 4, 0, Math.PI * 2);
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlacementHint(ctx, game) {
  const { input } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(255,214,106,0.95)';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click the ground to set your campfire down  (Esc to cancel)', VIEW_W / 2, 196);
  ctx.strokeStyle = 'rgba(255,214,106,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,24,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('LANTERNWOOD', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Five nights in the emberwood. Gather by day,', VIEW_W / 2, 262);
  ctx.fillText('keep the fire lit, and do not let the dark take you.', VIEW_W / 2, 292);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#bfe8a8';
  ctx.fillText('WASD move · click to chop and fight · E eat a berry · 1-3 craft', VIEW_W / 2, 352);
  ctx.fillStyle = '#fff3d0';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER to begin', VIEW_W / 2, 420);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#c9c9c9';
  ctx.fillText('Survive until the dawn of day 6. Wolves hunt at night and fear firelight.', VIEW_W / 2, 462);
  ctx.fillText('Berries feed you. Wood, stone and fiber become campfire, torch and spear.', VIEW_W / 2, 484);
  ctx.restore();
  void game;
}

function drawEndScreen(ctx, game, won) {
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20,40,20,0.72)' : 'rgba(30,10,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#bfe8a8' : '#ff8a7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'DAWN BREAKS — YOU SURVIVED' : 'THE DARK TOOK YOU', VIEW_W / 2, 260);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '19px sans-serif';
  ctx.fillText(`You lasted ${game.world.day - 1} ${game.world.day - 1 === 1 ? 'night' : 'nights'} in the emberwood.`, VIEW_W / 2, 310);
  ctx.fillText(`Wood ${game.stats.wood} · Stone ${game.stats.stone} · Berries ${game.stats.berries} · Wolves driven off ${game.stats.wolvesBeaten}`, VIEW_W / 2, 342);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#fff3d0';
  ctx.fillText('Press ENTER to play again', VIEW_W / 2, 410);
  ctx.restore();
}
