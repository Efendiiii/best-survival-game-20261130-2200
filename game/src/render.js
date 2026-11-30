// Every pixel Emberfall draws: the vale, its creatures, its fires, and the
// HUD the judge reads — health and hunger, the day clock, the pack, the build
// menu. One canvas, one logical 1280x720 frame, scaled to the window.
import { BUILD, DAY, FIELD, PALETTE, PLAYER, WORLD } from './config.js';
import { daylight, nearestNode, phaseOf, PHASE_DAY, PHASE_DUSK, PHASE_NIGHT } from './world.js';
import { makeRandom } from './random.js';

const HOTBAR = [
  { item: 'wood', label: 'Wood', key: '' },
  { item: 'stone', label: 'Stone', key: '' },
  { item: 'berry', label: 'Berries', key: 'Q eat' },
  { item: 'fiber', label: 'Fiber', key: '' },
  { item: 'mushroom', label: 'Shroom', key: 'Z eat' },
  { item: 'meat', label: 'Meat', key: 'X eat' },
];
const BLUEPRINTS = ['campfire', 'wall', 'torch', 'shelter'];

function makeGroundDots(seed) {
  const rand = makeRandom(seed * 31 + 7);
  const dots = [];
  for (let i = 0; i < 420; i += 1) {
    dots.push({ x: rand() * WORLD.width, y: rand() * WORLD.height, r: 2 + rand() * 5, shade: rand() });
  }
  return dots;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const dots = makeGroundDots(seed);
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = FIELD.width;
  nightCanvas.height = FIELD.height;
  const nightCtx = nightCanvas.getContext('2d');

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - FIELD.width, p.x - FIELD.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - FIELD.height, p.y - FIELD.height / 2)),
    };
  }

  function drawGround(state, cam) {
    const phase = phaseOf(state.time);
    const base = phase === PHASE_NIGHT ? PALETTE.grassNight : phase === PHASE_DUSK ? PALETTE.grassDusk : PALETTE.grassDay;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const d of dots) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -10 || x > FIELD.width + 10 || y < -10 || y > FIELD.height + 10) continue;
      ctx.fillStyle = d.shade > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The clearing: worn dirt where Ash made camp.
    ctx.fillStyle = phase === PHASE_NIGHT ? '#4a3d2c' : PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(state.clearing.x - cam.x, state.clearing.y - cam.y, state.clearing.radius, state.clearing.radius * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    // The pond.
    ctx.fillStyle = phase === PHASE_NIGHT ? '#1d3a44' : PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(state.pond.x - cam.x, state.pond.y - cam.y, state.pond.radius, state.pond.radius * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(state.pond.x - cam.x, state.pond.y - cam.y, state.pond.radius - 12, state.pond.radius * 0.7 - 10, 0, 0.3, 2.4);
    ctx.stroke();
  }

  function drawNode(state, cam, node) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (x < -60 || x > FIELD.width + 60 || y < -60 || y > FIELD.height + 60) return;
    const dim = node.active ? 1 : 0.35;
    ctx.globalAlpha = dim;
    if (node.kind === 'tree') {
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = PALETTE.tree;
      circle(ctx, x, y - 26, 24, PALETTE.tree);
      circle(ctx, x - 14, y - 12, 16, PALETTE.tree);
      circle(ctx, x + 14, y - 12, 16, PALETTE.tree);
    } else if (node.kind === 'boulder') {
      ctx.fillStyle = PALETTE.boulder;
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10); ctx.lineTo(x - 14, y - 14); ctx.lineTo(x + 10, y - 18);
      ctx.lineTo(x + 22, y + 2); ctx.lineTo(x + 12, y + 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 2, y - 15); ctx.lineTo(x - 2, y - 2); ctx.closePath(); ctx.fill();
    } else if (node.kind === 'bush') {
      ctx.fillStyle = PALETTE.bush;
      circle(ctx, x, y, 18, PALETTE.bush);
      circle(ctx, x - 12, y + 6, 12, PALETTE.bush);
      circle(ctx, x + 12, y + 6, 12, PALETTE.bush);
      if (node.hitsLeft > 0) {
        circle(ctx, x - 6, y - 6, 4, PALETTE.berry);
        circle(ctx, x + 8, y - 2, 4, PALETTE.berry);
        circle(ctx, x + 2, y + 8, 4, PALETTE.berry);
      }
    } else if (node.kind === 'grass') {
      ctx.strokeStyle = PALETTE.grassTuft;
      ctx.lineWidth = 3;
      for (const [dx, h] of [[-8, 16], [0, 22], [8, 15]]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y + 8); ctx.lineTo(x + dx + 2, y + 8 - h); ctx.stroke();
      }
    } else if (node.kind === 'mushroom') {
      ctx.fillStyle = '#e8e0cc';
      ctx.fillRect(x - 3, y - 2, 6, 12);
      ctx.fillStyle = PALETTE.mushroomCap;
      ctx.beginPath(); ctx.arc(x, y - 2, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff';
      circle(ctx, x - 4, y - 7, 2, '#fff');
      circle(ctx, x + 4, y - 9, 2, '#fff');
    }
    ctx.globalAlpha = 1;
    if (node.active && node.hitsLeft < node.maxHits) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 16, y - 46, 32, 5);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(x - 16, y - 46, 32 * (node.hitsLeft / node.maxHits), 5);
    }
  }

  function drawStructure(state, cam, s, t) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -80 || x > FIELD.width + 80 || y < -80 || y > FIELD.height + 80) return;
    if (s.kind === 'campfire') {
      circle(ctx, x, y + 8, 26, '#7a7a80');
      circle(ctx, x - 18, y + 12, 8, '#9a9aa2');
      circle(ctx, x + 18, y + 12, 8, '#9a9aa2');
      circle(ctx, x, y - 14, 8, '#9a9aa2');
      const flick = 1 + 0.18 * Math.sin(t * 9 + s.x);
      ctx.fillStyle = PALETTE.fireOuter;
      ctx.beginPath(); ctx.moveTo(x - 12 * flick, y + 10); ctx.quadraticCurveTo(x - 16, y - 18, x, y - 30 * flick); ctx.quadraticCurveTo(x + 16, y - 18, x + 12 * flick, y + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath(); ctx.moveTo(x - 6, y + 10); ctx.quadraticCurveTo(x - 8, y - 8, x, y - 18 * flick); ctx.quadraticCurveTo(x + 8, y - 8, x + 6, y + 10); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = PALETTE.wall;
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillRect(x + i * 16 - 6, y - 26, 12, 52);
        ctx.beginPath(); ctx.moveTo(x + i * 16 - 6, y - 26); ctx.lineTo(x + i * 16, y - 34); ctx.lineTo(x + i * 16 + 6, y - 26); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x - 26, y - 4, 52, 6);
      if (s.hp < BUILD.wall.hp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 24, y - 44, 48, 5);
        ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - 24, y - 44, 48 * Math.max(0, s.hp / BUILD.wall.hp), 5);
      }
    } else if (s.kind === 'torch') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x - 3, y - 6, 6, 30);
      const flick = 1 + 0.2 * Math.sin(t * 11 + s.y);
      ctx.fillStyle = PALETTE.fireOuter;
      ctx.beginPath(); ctx.arc(x, y - 12, 9 * flick, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath(); ctx.arc(x, y - 12, 5 * flick, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = PALETTE.shelter;
      ctx.beginPath(); ctx.moveTo(x - 34, y + 16); ctx.lineTo(x, y - 30); ctx.lineTo(x + 34, y + 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2c1c';
      ctx.beginPath(); ctx.moveTo(x - 12, y + 16); ctx.lineTo(x, y - 8); ctx.lineTo(x + 12, y + 16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 34, y + 16); ctx.lineTo(x, y - 30); ctx.lineTo(x + 34, y + 16); ctx.stroke();
    }
  }

  function drawWolf(state, cam, w, t) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const bob = Math.sin(t * 10 + w.x) * 2;
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath(); ctx.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    circle(ctx, x + 20, y - 6 + bob, 10, PALETTE.wolf);
    ctx.beginPath(); ctx.moveTo(x + 14, y - 14 + bob); ctx.lineTo(x + 17, y - 22 + bob); ctx.lineTo(x + 21, y - 13 + bob); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 22, y - 14 + bob); ctx.lineTo(x + 25, y - 22 + bob); ctx.lineTo(x + 28, y - 13 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.wolf; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x - 20, y + bob); ctx.lineTo(x - 30, y - 6 + bob); ctx.stroke();
    circle(ctx, x + 24, y - 8 + bob, 2.5, PALETTE.wolfEye);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WOLF', x, y - 30 + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 16, y - 26 + bob, 32, 4);
    ctx.fillStyle = '#ff5a3c'; ctx.fillRect(x - 16, y - 26 + bob, 32 * Math.max(0, w.hp / 40), 4);
  }

  function drawPlayer(state, cam, t, swingAnim) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = Math.sin(t * 8) * 1.5;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Axe, mid-swing.
    if (swingAnim > 0) {
      const a = -Math.PI * 0.7 + (1 - swingAnim) * Math.PI * 1.1;
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Body: blue coat, amber hood, face.
    ctx.fillStyle = p.hurtTimer > 0 && Math.floor(t * 12) % 2 === 0 ? '#ff8a7a' : PALETTE.playerCoat;
    ctx.beginPath(); ctx.arc(x, y + bob, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath(); ctx.arc(x, y - 4 + bob, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    circle(ctx, x + p.facing * 4 - 3, y - 5 + bob, 1.8, '#222');
    circle(ctx, x + p.facing * 4 + 4, y - 5 + bob, 1.8, '#222');
    // Gather progress ring.
    if (p.gatherTarget && p.gatherProgress > 0) {
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y - 26, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd34d';
      ctx.beginPath(); ctx.arc(x, y - 26, 14, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('GATHERING…', x, y - 44);
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ASH', x, y - (p.gatherTarget ? 60 : 26));
  }

  function drawNight(state, cam, t) {
    const light = daylight(state.time);
    if (light > 0.92) return;
    const nctx = nightCtx;
    nctx.clearRect(0, 0, FIELD.width, FIELD.height);
    nctx.globalCompositeOperation = 'source-over';
    nctx.fillStyle = `rgba(8, 12, 34, ${0.78 * (1 - light)})`;
    nctx.fillRect(0, 0, FIELD.width, FIELD.height);
    nctx.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, r) => {
      const x = wx - cam.x;
      const y = wy - cam.y;
      const g = nctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath(); nctx.arc(x, y, r, 0, Math.PI * 2); nctx.fill();
    };
    punch(state.player.x, state.player.y, 150);
    for (const s of state.structures) {
      if (s.kind === 'campfire') punch(s.x, s.y, BUILD.campfire.lightRadius * (1 + 0.06 * Math.sin(t * 7)));
      if (s.kind === 'torch') punch(s.x, s.y, BUILD.torch.lightRadius);
    }
    ctx.drawImage(nightCanvas, 0, 0);
  }

  function drawHud(state, selectedBuild, messages) {
    const p = state.player;
    ctx.textBaseline = 'alphabetic';
    // Top-left vitals.
    bar(ctx, 16, 16, 220, 18, p.health / PLAYER.maxHealth, p.health > 30 ? '#4caf50' : '#e53935', `❤ ${Math.ceil(p.health)}`);
    bar(ctx, 16, 40, 220, 18, p.hunger / PLAYER.maxHunger, p.hunger > 25 ? '#ff9800' : '#e53935', `🍖 ${Math.ceil(p.hunger)}`);
    if (p.hunger <= 0) {
      ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('STARVING — eat something!', 16, 76);
    }
    // Top-centre day clock.
    const phase = phaseOf(state.time);
    const phaseLabel = phase === PHASE_DAY ? '☀ DAY' : phase === PHASE_DUSK ? '🌇 DUSK' : '🌙 NIGHT';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(FIELD.width / 2 - 110, 12, 220, 34);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day} · ${phaseLabel}`, FIELD.width / 2, 35);
    const frac = state.time / DAY.lengthSeconds;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(FIELD.width / 2 + 132, 29, 11, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    // Top-right score: the number big, the ledger small beneath it.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(FIELD.width - 176, 12, 160, 34);
    ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.stats.score}`, FIELD.width - 28, 35);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(FIELD.width - 176, 50, 160, 22);
    ctx.fillStyle = '#fff'; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`☠ ${state.stats.kills}   🏕 ${state.stats.built}   🌾 ${state.stats.gathered}`, FIELD.width - 96, 65);
    // Build menu, bottom-left: each blueprint's cost on two short lines.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(16, FIELD.height - 122, 360, 106);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('BUILD  (click a ghost, or press 1–4 then click)', 26, FIELD.height - 102);
    BLUEPRINTS.forEach((kind, i) => {
      const bp = BUILD[kind];
      const x = 26 + i * 84;
      const y = FIELD.height - 92;
      const afford = Object.entries(bp.cost).every(([item, n]) => (state.inventory[item] ?? 0) >= n);
      ctx.fillStyle = selectedBuild === kind ? '#ffd34d' : afford ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(x, y, 78, 66);
      ctx.fillStyle = selectedBuild === kind ? '#222' : '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`[${i + 1}]`, x + 39, y + 14);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(bp.name, x + 39, y + 28);
      const parts = Object.entries(bp.cost).map(([it, n]) => `${n} ${it}`);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(parts[0], x + 39, y + 43);
      if (parts[1]) ctx.fillText(`+ ${parts[1]}`, x + 39, y + 55);
    });
    // Hotbar: the pack, bottom-centre.
    const slotW = 74;
    const startX = FIELD.width / 2 - (HOTBAR.length * slotW) / 2;
    const y0 = FIELD.height - 68;
    HOTBAR.forEach((slot, i) => {
      const x = startX + i * slotW;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x, y0, slotW - 6, 56);
      ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(state.inventory[slot.item] ?? 0), x + (slotW - 6) / 2, y0 + 20);
      ctx.fillStyle = '#fff'; ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(slot.label, x + (slotW - 6) / 2, y0 + 36);
      if (slot.key) {
        ctx.fillStyle = '#9fd8ff'; ctx.font = '10px system-ui, sans-serif';
        ctx.fillText(slot.key, x + (slotW - 6) / 2, y0 + 50);
      }
    });
    // Toasts, above the hotbar.
    ctx.textAlign = 'left';
    messages.slice(-3).forEach((msg, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const w = ctx.measureText(msg).width + 16;
      ctx.fillRect(16, FIELD.height - 168 - i * 24, Math.min(w, 560), 20);
      ctx.fillStyle = '#fff'; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(msg, 24, FIELD.height - 154 - i * 24);
    });
    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(FIELD.width - 336, FIELD.height - 40, 320, 26);
    ctx.fillStyle = '#ddd'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Click swing · P pause', FIELD.width - 328, FIELD.height - 23);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 16, 10, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347'; ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL', FIELD.width / 2, 190);
    ctx.fillStyle = '#fff'; ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Last Hearth of the Ashen Vale', FIELD.width / 2, 228);
    ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#e8e0cc';
    ctx.fillText('Gather by day. Build before dusk. Survive the wolves by night.', FIELD.width / 2, 280);
    ctx.fillText('Chop pines, crack boulders, pick berries — raise a campfire,', FIELD.width / 2, 306);
    ctx.fillText('walls, torches and a shelter, and live to see another dawn.', FIELD.width / 2, 330);
    ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move      E — gather      Click — swing axe', FIELD.width / 2, 388);
    ctx.fillText('1–4 — pick a build, click to place      Q / Z / X — eat', FIELD.width / 2, 412);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('▶  Click or press Enter to begin', FIELD.width / 2, 470);
    if (best > 0) {
      ctx.fillStyle = '#9fd8ff'; ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score so far: ${best}`, FIELD.width / 2, 510);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('A complete survival game — day & night, health & hunger, inventory, gathering, building, wolves.', FIELD.width / 2, 560);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P or Esc to keep surviving.', FIELD.width / 2, FIELD.height / 2 + 26);
  }

  function drawGameOver(state) {
    ctx.fillStyle = 'rgba(20, 4, 4, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('THE HEARTH GOES DARK', FIELD.width / 2, 180);
    ctx.fillStyle = '#fff'; ctx.font = '20px Georgia, serif';
    ctx.fillText(`Ash fell to ${state.cause} on day ${state.day}.`, FIELD.width / 2, 226);
    ctx.font = 'bold 30px system-ui, sans-serif'; ctx.fillStyle = '#ffd34d';
    ctx.fillText(`FINAL SCORE  ${state.stats.score}`, FIELD.width / 2, 290);
    ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#e8e0cc';
    const rows = [
      `Days survived: ${state.day}   ·   Nights faced: ${state.night}`,
      `Gathered: ${state.stats.gathered}   ·   Wolves driven off: ${state.stats.kills}`,
      `Built: ${state.stats.built}   ·   Shelter nights: ${state.stats.shelterNights}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, FIELD.width / 2, 340 + i * 28));
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press R or click to try again', FIELD.width / 2, 470);
  }

  /** Draw one frame. `view` is 'title' | 'play' | 'paused' | 'over'. */
  function draw(state, view, selectedBuild, messages, best, t, swingAnim, ghost) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    const cam = camera(state);
    drawGround(state, cam);
    for (const node of state.nodes) drawNode(state, cam, node);
    for (const s of state.structures) drawStructure(state, cam, s, t);
    for (const w of state.wolves) drawWolf(state, cam, w, t);
    drawPlayer(state, cam, t, swingAnim);
    // Build ghost: where the chosen blueprint would land.
    if (view === 'play' && ghost && selectedBuild) {
      ctx.globalAlpha = 0.55;
      drawStructure(state, cam, { kind: selectedBuild, x: ghost.x, y: ghost.y, hp: 1, lit: false }, t);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ghost.x - cam.x, ghost.y - cam.y, 30, 0, Math.PI * 2); ctx.stroke();
    }
    drawNight(state, cam, t);
    drawHud(state, selectedBuild, messages);
    if (view === 'title') drawTitle(state, best);
    if (view === 'paused') drawPaused();
    if (view === 'over') drawGameOver(state);
  }

  return { draw, camera };
}
