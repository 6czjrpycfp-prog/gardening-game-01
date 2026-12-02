// Everything drawn: sky and hills, the beds and crops, the HUD (coins, quota, season
// calendar, seed and harvest inventory, tool belt), particles, and the title, pause,
// day-end and result screens. The game state is read, never changed, here.
import { CROPS, CROP_ORDER, FIELD, FONT, GRID, PALETTE, SEASONS, STAGE_RIPE, TOTAL_DAYS } from './config.js';
import { plotRect } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_DAY_END = 3;
export const SCREEN_OVER = 4;

/** Clickable HUD regions, in logical pixels (packets buy seeds, tools pick the tool). */
export function hitRegions() {
  const packets = CROP_ORDER.map((key, i) => ({ key, x: 96 + i * 78, y: 62, w: 70, h: 44 }));
  const tools = [0, 1, 2].map((t, i) => ({ tool: t, x: 1050 + i * 72, y: 62, w: 64, h: 44 }));
  return { packets, tools };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A tiny crop icon for packets and the harvest tally. */
function drawCropIcon(ctx, key, x, y, s) {
  const crop = CROPS[key];
  ctx.save();
  ctx.translate(x, y);
  if (key === 'carrot') {
    ctx.fillStyle = '#e8823a';
    ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.1); ctx.lineTo(s * 0.3, -s * 0.1); ctx.lineTo(0, s * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4e9a3a'; ctx.lineWidth = s * 0.12;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.lineTo(-s * 0.25, -s * 0.5); ctx.moveTo(0, -s * 0.1); ctx.lineTo(s * 0.25, -s * 0.5); ctx.stroke();
  } else if (key === 'tomato') {
    ctx.fillStyle = '#e84a3a'; circle(ctx, 0, s * 0.1, s * 0.42);
    ctx.fillStyle = '#4e9a3a'; circle(ctx, 0, -s * 0.32, s * 0.16);
  } else if (key === 'sunflower') {
    ctx.fillStyle = '#f2c94c';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * s * 0.34, Math.sin(a) * s * 0.34, s * 0.2, s * 0.12, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#8a5a2b'; circle(ctx, 0, 0, s * 0.26);
  } else if (key === 'pumpkin') {
    ctx.fillStyle = '#ef7d1a';
    ctx.beginPath(); ctx.ellipse(0, s * 0.1, s * 0.44, s * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d96a10'; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.24); ctx.lineTo(0, s * 0.44); ctx.stroke();
    ctx.strokeStyle = '#4e9a3a'; ctx.beginPath(); ctx.moveTo(0, -s * 0.26); ctx.quadraticCurveTo(s * 0.2, -s * 0.5, s * 0.34, -s * 0.4); ctx.stroke();
  } else {
    ctx.fillStyle = '#e83a6b';
    circle(ctx, -s * 0.2, s * 0.08, s * 0.2); circle(ctx, s * 0.2, s * 0.08, s * 0.2); circle(ctx, 0, s * 0.26, s * 0.2);
    ctx.fillStyle = '#4e9a3a'; leaf(ctx, 0, -s * 0.2, s * 0.5, 0, '#4e9a3a');
  }
  ctx.restore();
}

/** A crop growing in its plot, drawn by stage. `t` is wall-clock seconds (for sway/sparkle). */
function drawCrop(ctx, key, stage, progress, cx, baseY, w, t, ripe) {
  const crop = CROPS[key];
  const sway = Math.sin(t * 1.6 + cx * 0.05) * 2;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  if (stage === 0) {
    ctx.fillStyle = crop.seed;
    circle(ctx, -8, -4, 3); circle(ctx, 4, -6, 3); circle(ctx, 0, -2, 3);
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
  } else if (stage === 1) {
    ctx.strokeStyle = '#4e9a3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
    leaf(ctx, 0, -14, 16, -0.7, crop.sprout);
    leaf(ctx, 0, -14, 16, 0.7, crop.sprout);
  } else {
    const h = stage === 2 ? 30 + progress * 14 : 46;
    ctx.strokeStyle = key === 'pumpkin' ? '#3f7a2e' : '#4e9a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -h * 0.6, 0, -h); ctx.stroke();
    leaf(ctx, -4, -h * 0.45, 20, -0.9, '#5da24a');
    leaf(ctx, 4, -h * 0.65, 20, 0.9, '#5da24a');
    if (key === 'sunflower') {
      ctx.save(); ctx.translate(0, -h - 12);
      ctx.fillStyle = '#f2c94c';
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 13, Math.sin(a) * 13, 7, 4, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = stage >= STAGE_RIPE ? '#8a5a2b' : '#a8b06a'; circle(ctx, 0, 0, 10);
      ctx.restore();
    } else if (key === 'pumpkin') {
      ctx.fillStyle = stage >= STAGE_RIPE ? crop.ripe : '#7ab648';
      ctx.beginPath(); ctx.ellipse(0, -14, stage >= STAGE_RIPE ? 22 : 13, stage >= STAGE_RIPE ? 17 : 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d96a10'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 2); ctx.stroke();
    } else if (key === 'tomato') {
      const n = stage >= STAGE_RIPE ? 3 : 2;
      ctx.fillStyle = stage >= STAGE_RIPE ? crop.ripe : '#7ab648';
      for (let i = 0; i < n; i += 1) circle(ctx, -12 + i * 12, -8 - (i % 2) * 8, 8);
    } else if (key === 'strawberry') {
      if (stage >= STAGE_RIPE) {
        ctx.fillStyle = crop.ripe;
        circle(ctx, -10, -10, 6); circle(ctx, 8, -14, 6); circle(ctx, 0, -4, 6);
        ctx.fillStyle = '#fff'; circle(ctx, -8, -12, 1.5); circle(ctx, 10, -16, 1.5);
      } else {
        ctx.fillStyle = '#fff';
        circle(ctx, -10, -16, 4); circle(ctx, 8, -20, 4); circle(ctx, 0, -10, 4);
      }
    } else { // carrot: leafy top, orange shoulder in the soil
      leaf(ctx, 0, -h * 0.8, 22, -0.6, '#5da24a');
      leaf(ctx, 0, -h * 0.8, 22, 0.6, '#5da24a');
      leaf(ctx, 0, -h, 20, 0, '#6fae4e');
      if (stage >= STAGE_RIPE) {
        ctx.fillStyle = crop.ripe;
        ctx.beginPath(); ctx.ellipse(0, -2, 12, 7, 0, 0, Math.PI); ctx.fill();
      }
    }
  }
  ctx.restore();
  if (ripe) {
    // Sparkles on a ripe crop, so the eye finds what to harvest.
    const tw = 0.5 + 0.5 * Math.sin(t * 4 + cx);
    ctx.fillStyle = `rgba(255, 243, 180, ${0.4 + 0.6 * tw})`;
    const sx = cx - 24 + ((t * 23 + cx) % 48);
    circle(ctx, sx, baseY - 52 - ((t * 17 + cx) % 20), 2.5);
    circle(ctx, cx + 26, baseY - 30 - ((t * 13 + cx * 2) % 26), 2);
  }
}

function drawPest(ctx, kind, cx, cy, t) {
  const hop = kind === 'rabbit' ? Math.abs(Math.sin(t * 6)) * -8 : 0;
  ctx.save();
  ctx.translate(cx, cy + hop);
  if (kind === 'aphid') {
    ctx.fillStyle = '#2c2417';
    circle(ctx, 0, 0, 7);
    ctx.strokeStyle = '#2c2417'; ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath(); ctx.moveTo(-5, -4 + i * 4); ctx.lineTo(-12, -8 + i * 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, -4 + i * 4); ctx.lineTo(12, -8 + i * 5); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; circle(ctx, -3, -3, 1.6); circle(ctx, 3, -3, 1.6);
  } else {
    ctx.fillStyle = '#b8a88f';
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-14, -12, 4, 10, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-7, -13, 4, 10, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c2417'; circle(ctx, 10, -4, 1.8);
    ctx.fillStyle = '#e88a9a'; circle(ctx, 15, 0, 2);
  }
  ctx.restore();
}

function drawWeed(ctx, cx, cy, t) {
  ctx.strokeStyle = '#3f7a2e'; ctx.lineWidth = 3;
  const sway = Math.sin(t * 2 + cx) * 3;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath(); ctx.moveTo(cx + i * 10, cy); ctx.quadraticCurveTo(cx + i * 10 + sway, cy - 16, cx + i * 12 + sway, cy - 26 - Math.abs(i) * -4); ctx.stroke();
  }
  ctx.fillStyle = '#7ab648';
  circle(ctx, cx - 10, cy - 24, 4); circle(ctx, cx + 10, cy - 26, 4);
}

/** The watering can the player carries: drawn at the cursor while the water tool is picked. */
function drawWateringCan(ctx, x, y, pouring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.15);
  ctx.fillStyle = '#3e7cb1';
  rr(ctx, -16, -14, 30, 24, 6); ctx.fill();
  ctx.fillStyle = '#2f6390';
  ctx.fillRect(-20, -10, 8, 8); // handle mount
  ctx.strokeStyle = '#2f6390'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-16, -8); ctx.quadraticCurveTo(-30, -14, -28, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(30, 6); ctx.stroke(); // spout
  ctx.fillStyle = '#7fb8dd';
  ctx.beginPath(); ctx.moveTo(28, 2); ctx.lineTo(38, 10); ctx.lineTo(32, 14); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
  if (pouring) {
    ctx.fillStyle = '#4fc3f7';
    for (let i = 0; i < 5; i += 1) circle(ctx, 32 + i * 3, 16 + i * 7 + ((Date.now() / 90 + i * 13) % 14), 2.2);
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, filled, s = 9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#e84a3a' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.7);
  ctx.bezierCurveTo(-s * 1.2, -s * 0.2, -s * 0.6, -s, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.6, -s, s * 1.2, -s * 0.2, 0, s * 0.7);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * DPR;
  canvas.height = FIELD.height * DPR;
  ctx.scale(DPR, DPR);

  function sky(season, t) {
    const top = season === 'Spring' ? PALETTE.skySpring : season === 'Summer' ? PALETTE.skySummer : PALETTE.skyAutumn;
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, '#cfeec0');
    grad.addColorStop(1, '#8fce7a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    circle(ctx, 1120, 66, 30);
    ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
    circle(ctx, 1120, 66, 42);
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((t * 8 + i * 430) % 1400) - 60;
      const cy = 34 + i * 22;
      ctx.beginPath(); ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 30, cy + 6, 36, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Hills and fence at the back of the garden.
    ctx.fillStyle = '#6aa84f';
    ctx.beginPath(); ctx.moveTo(0, 130); ctx.quadraticCurveTo(320, 96, 640, 126); ctx.quadraticCurveTo(960, 152, 1280, 118); ctx.lineTo(1280, 150); ctx.lineTo(0, 150); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9805a';
    for (let x = 60; x < 1280; x += 90) ctx.fillRect(x, 108, 8, 26);
    ctx.fillRect(0, 116, 1280, 5);
    // Wildflowers and grass tufts on the lawn below the beds.
    const flowers = [70, 210, 330, 470, 620, 760, 900, 1040, 1180];
    const petalColors = ['#ff8fb3', '#ffffff', '#c9a7ff', '#ffd94d'];
    flowers.forEach((fx, i) => {
      const fy = 596 + (i % 3) * 16;
      ctx.strokeStyle = '#4e9a3a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(fx, fy + 12); ctx.lineTo(fx, fy - 4); ctx.stroke();
      ctx.fillStyle = petalColors[i % petalColors.length];
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2 + i;
        circle(ctx, fx + Math.cos(a) * 5, fy - 6 + Math.sin(a) * 5, 3);
      }
      ctx.fillStyle = '#f2c94c';
      circle(ctx, fx, fy - 6, 3);
    });
    ctx.strokeStyle = '#5f9c44'; ctx.lineWidth = 2;
    [150, 420, 700, 980, 1220].forEach((gx, i) => {
      const gy = 620 + (i % 2) * 12;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 12); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 10); ctx.stroke();
    });
  }

  function drawPlots(state, screen, t, hoverPlot) {
    for (let row = 0; row < GRID.rows; row += 1) {
      const bedY = GRID.originY + row * (GRID.plotH + GRID.gapY) - 8;
      ctx.fillStyle = PALETTE.bed;
      rr(ctx, GRID.originX - 12, bedY, GRID.cols * (GRID.plotW + GRID.gapX) - GRID.gapX + 24, GRID.plotH + 16, 12);
      ctx.fill();
    }
    for (let i = 0; i < state.plots.length; i += 1) {
      const p = state.plots[i];
      const r = plotRect(i);
      const wet = p.water > 0.45;
      ctx.fillStyle = p.withered ? '#7a6a52' : wet ? PALETTE.soilWet : PALETTE.soil;
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f += 1) {
        const fy = r.y + (r.h / 4) * f;
        ctx.beginPath(); ctx.moveTo(r.x + 10, fy); ctx.lineTo(r.x + r.w - 10, fy); ctx.stroke();
      }
      // Moisture sheen.
      if (wet) {
        ctx.fillStyle = 'rgba(79,195,247,0.16)';
        rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
      }
      const cx = r.x + r.w / 2;
      const baseY = r.y + r.h - 14;
      if (p.withered) {
        ctx.strokeStyle = '#5d4a33'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - 8, baseY); ctx.lineTo(cx, baseY - 26); ctx.lineTo(cx + 8, baseY); ctx.stroke();
      } else if (p.crop !== null) {
        drawCrop(ctx, p.crop, p.stage, p.progress, cx, baseY, r.w, t, p.stage >= STAGE_RIPE);
        // Water drops still needed: a blue droplet badge on thirsty growing crops.
        if (p.stage < STAGE_RIPE && p.water < 0.25) {
          ctx.fillStyle = '#4fc3f7';
          ctx.beginPath(); ctx.moveTo(r.x + r.w - 16, r.y + 12); ctx.quadraticCurveTo(r.x + r.w - 26, r.y + 26, r.x + r.w - 16, r.y + 28); ctx.quadraticCurveTo(r.x + r.w - 6, r.y + 26, r.x + r.w - 16, r.y + 12); ctx.fill();
        }
      } else if (p.weed) {
        drawWeed(ctx, cx - 20, baseY, t);
        drawWeed(ctx, cx + 24, baseY - 6, t + 2);
      }
      if (p.pest !== null) drawPest(ctx, p.pest.kind, cx + 34, baseY - 8, t);
      if (screen === SCREEN_PLAY && hoverPlot === i) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
        rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12); ctx.stroke();
      }
    }
  }

  function drawHud(state, quotaToday, t) {
    // Top bar.
    ctx.fillStyle = 'rgba(44,36,23,0.88)';
    ctx.fillRect(0, 0, 1280, 56);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2c94c';
    circle(ctx, 30, 29, 11);
    ctx.fillStyle = '#b8860b';
    ctx.font = '800 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('c', 30, 29);
    ctx.fillStyle = '#fff8e7';
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`${state.coins}`, 48, 29);
    ctx.font = '600 16px ' + FONT;
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(`Score ${state.score}`, 150, 29);
    // Quota progress.
    const qx = 300;
    const frac = Math.min(1, state.earnedToday / quotaToday);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rr(ctx, qx, 18, 190, 18, 9); ctx.fill();
    ctx.fillStyle = frac >= 1 ? '#7ec850' : '#f2c94c';
    if (frac > 0) { rr(ctx, qx, 18, 190 * frac, 18, 9); ctx.fill(); }
    ctx.fillStyle = '#fff8e7';
    ctx.font = '600 14px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`Day quota ${state.earnedToday}/${quotaToday}`, qx, 46);
    // Season calendar: 9 day dots, today highlighted, done days green.
    const seasonIdx = Math.floor((state.day - 1) / 3);
    ctx.textAlign = 'center';
    ctx.font = '700 17px ' + FONT;
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(`Day ${state.day} of ${TOTAL_DAYS} · ${SEASONS[seasonIdx]}`, 700, 20);
    for (let d = 1; d <= TOTAL_DAYS; d += 1) {
      const dx = 590 + (d - 1) * 26;
      const done = d < state.day;
      ctx.fillStyle = d === state.day ? '#ffd94d' : done ? '#7ec850' : 'rgba(255,255,255,0.3)';
      circle(ctx, dx, 42, d === state.day ? 8 : 6);
      ctx.fillStyle = d === state.day ? '#2c2417' : '#fff8e7';
      ctx.font = '700 10px ' + FONT;
      ctx.fillText(String(d), dx, 42);
    }
    // Hearts.
    for (let h = 0; h < 3; h += 1) drawHeart(ctx, 1000 + h * 26, 28, h < state.hearts);
    // Combo.
    if (state.combo > 1) {
      ctx.fillStyle = '#ff9f1c';
      ctx.font = '800 20px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(`COMBO x${state.combo}`, 1252, 22);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      rr(ctx, 1152, 34, 100, 8, 4); ctx.fill();
      ctx.fillStyle = '#ff9f1c';
      rr(ctx, 1152, 34, 100 * (state.comboT / 3.5), 8, 4); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,248,231,0.6)';
      ctx.font = '600 13px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText('Harvest fast to build a combo', 1252, 28);
    }
    ctx.textAlign = 'left';

    // Inventory bar.
    ctx.fillStyle = 'rgba(255,248,231,0.94)';
    ctx.fillRect(0, 56, 1280, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 12px ' + FONT;
    ctx.fillText('SEEDS', 18, 72);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 11px ' + FONT;
    ctx.fillText('(Q W E R T)', 18, 92);
    const regions = hitRegions();
    for (const pkt of regions.packets) {
      const crop = CROPS[pkt.key];
      const locked = state.day < crop.unlockDay;
      const selected = state.selectedCrop === pkt.key;
      ctx.fillStyle = selected ? '#ffe9a8' : '#ffffff';
      rr(ctx, pkt.x, pkt.y, pkt.w, pkt.h, 8); ctx.fill();
      ctx.strokeStyle = selected ? '#e8823a' : '#d8c9a8'; ctx.lineWidth = selected ? 3 : 1.5;
      rr(ctx, pkt.x, pkt.y, pkt.w, pkt.h, 8); ctx.stroke();
      if (locked) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '700 12px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText('LOCKED', pkt.x + pkt.w / 2, pkt.y + 16);
        ctx.font = '600 10px ' + FONT;
        ctx.fillText(`Day ${crop.unlockDay}`, pkt.x + pkt.w / 2, pkt.y + 34);
      } else {
        drawCropIcon(ctx, pkt.key, pkt.x + 16, pkt.y + 22, 15);
        ctx.fillStyle = PALETTE.text;
        ctx.font = '700 15px ' + FONT;
        ctx.textAlign = 'left';
        ctx.fillText(`x${state.seeds[pkt.key]}`, pkt.x + 32, pkt.y + 19);
        ctx.fillStyle = '#b8860b';
        ctx.font = '600 11px ' + FONT;
        ctx.fillText(`${crop.cost}c`, pkt.x + 32, pkt.y + 35);
      }
      ctx.textAlign = 'left';
    }
    // Harvest tally.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 12px ' + FONT;
    ctx.fillText('HARVEST', 512, 72);
    let hx = 512;
    for (const key of CROP_ORDER) {
      drawCropIcon(ctx, key, hx + 12, 94, 11);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 13px ' + FONT;
      ctx.fillText(`x${state.harvested[key]}`, hx + 26, 94);
      hx += 62;
    }
    // Tool belt.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 12px ' + FONT;
    ctx.fillText('TOOLS', 1050, 72);
    const toolNames = ['Seed', 'Water', 'Pick'];
    for (const tool of regions.tools) {
      const selected = state.tool === tool.tool;
      ctx.fillStyle = selected ? '#2c2417' : '#ffffff';
      rr(ctx, tool.x, tool.y, tool.w, tool.h, 8); ctx.fill();
      ctx.strokeStyle = selected ? '#f2c94c' : '#d8c9a8'; ctx.lineWidth = selected ? 3 : 1.5;
      rr(ctx, tool.x, tool.y, tool.w, tool.h, 8); ctx.stroke();
      ctx.fillStyle = selected ? '#fff8e7' : PALETTE.text;
      ctx.font = '700 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(toolNames[tool.tool], tool.x + tool.w / 2, tool.y + 18);
      ctx.fillStyle = selected ? '#f2c94c' : PALETTE.muted;
      ctx.font = '600 10px ' + FONT;
      ctx.fillText(`key ${tool.tool + 1}`, tool.x + tool.w / 2, tool.y + 34);
      ctx.textAlign = 'left';
    }
  }

  function drawBottomBar(state, t) {
    ctx.fillStyle = 'rgba(44,36,23,0.88)';
    ctx.fillRect(0, 664, 1280, 56);
    // Day timer: a sun travelling across the bar.
    const frac = state.dayTime / 75;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rr(ctx, 18, 690, 220, 10, 5); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    rr(ctx, 18, 690, 220 * Math.min(1, frac), 10, 5); ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.font = '600 14px ' + FONT;
    ctx.textAlign = 'left';
    const left = Math.max(0, Math.ceil(75 - state.dayTime));
    ctx.fillText(`Day ends in ${left}s`, 250, 696);
    // Tip.
    const tips = [
      'Water thirsty crops so they keep growing — dry soil stops growth.',
      'Harvest ripe crops quickly in a row to build a x5 combo.',
      'Click aphids and rabbits before they eat your crops!',
      'Sunflowers call bees that water a thirsty plot for you.',
      'Autumn pumpkins are worth double. Plant them in Summer!',
    ];
    ctx.fillStyle = 'rgba(255,248,231,0.8)';
    ctx.font = '600 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(tips[Math.floor(t / 9) % tips.length], 700, 696);
    ctx.textAlign = 'right';
    ctx.fillText('P pause · M mute · click a plot to tend it', 1262, 696);
    ctx.textAlign = 'left';
  }

  function drawFx(state) {
    for (const pt of state.particles) {
      const a = 1 - pt.life / pt.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      circle(ctx, pt.x, pt.y, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      const a = 1 - f.life / f.maxLife;
      ctx.globalAlpha = a;
      ctx.font = '800 20px ' + FONT;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(44,36,23,0.7)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
    if (state.bee !== null) {
      const k = Math.min(1, state.bee.t / state.bee.dur);
      const bx = state.bee.fx + (state.bee.tx - state.bee.fx) * k;
      const by = state.bee.fy + (state.bee.ty - state.bee.fy) * k - Math.sin(k * Math.PI) * 40;
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath(); ctx.ellipse(bx, by, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c2417';
      ctx.fillRect(bx - 2, by - 5, 2, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(bx - 2, by - 8, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 3, by - 8, 5, 3, 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(44,36,23,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = PALETTE.panel;
    ctx.shadowColor = PALETTE.shadow;
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  function drawTitle(state, best, t) {
    panel(340, 150, 600, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4e9a3a';
    ctx.font = '800 54px ' + FONT;
    ctx.fillText('SUNNY ACRES', 640, 226);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 19px ' + FONT;
    ctx.fillText('A garden against the clock', 640, 262);
    ctx.font = '600 16px ' + FONT;
    ctx.fillStyle = '#5d4a33';
    const lines = [
      'Plant seeds, water them, harvest them ripe.',
      'Meet each day\'s quota before the sun sets — 9 days, 3 seasons.',
      'Chain harvests into a x5 combo. Shoo aphids and rabbits!',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 300 + i * 26));
    ctx.font = '700 16px ' + FONT;
    ctx.fillStyle = '#2c2417';
    ctx.fillText('Click a plot to tend it · 1/2/3 tools · Q W E R T seeds', 640, 396);
    ctx.fillStyle = '#e8823a';
    ctx.font = '800 22px ' + FONT;
    const pulse = 0.75 + 0.25 * Math.sin(t * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('Click or press Space to start', 640, 440);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 15px ' + FONT;
      ctx.fillText(`Best score: ${best}`, 640, 500);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    panel(440, 250, 400, 160);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 34px ' + FONT;
    ctx.fillText('Paused', 640, 310);
    ctx.font = '600 16px ' + FONT;
    ctx.fillStyle = '#5d4a33';
    ctx.fillText('Press P or click to keep gardening', 640, 350);
    ctx.textAlign = 'left';
  }

  function drawDayEnd(state) {
    const r = state.dayReport;
    if (r === null) return;
    panel(390, 190, 500, 320);
    ctx.textAlign = 'center';
    ctx.fillStyle = r.met ? '#4e9a3a' : '#e84a3a';
    ctx.font = '800 34px ' + FONT;
    ctx.fillText(r.met ? `Day ${r.day} complete!` : `Day ${r.day} — quota missed`, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 19px ' + FONT;
    ctx.fillText(`Earned ${r.earned} coins  ·  quota was ${r.quota}`, 640, 296);
    if (r.met) ctx.fillText(`Quota bonus +${r.bonus} coins`, 640, 328);
    ctx.fillStyle = '#5d4a33';
    ctx.font = '600 16px ' + FONT;
    ctx.fillText(`Hearts left: ${Math.max(0, r.hearts)} / 3`, 640, 362);
    if (r.day < TOTAL_DAYS && r.hearts > 0) {
      ctx.fillStyle = '#2c2417';
      ctx.font = '600 16px ' + FONT;
      const nextSeason = SEASONS[Math.floor(r.day / 3)];
      ctx.fillText(r.day % 3 === 0 ? `Tomorrow: ${nextSeason} begins!` : 'Tomorrow brings a fresh day.', 640, 396);
    }
    ctx.fillStyle = '#e8823a';
    ctx.font = '800 20px ' + FONT;
    ctx.fillText('Click or press Space to continue', 640, 448);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    panel(340, 150, 600, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.won ? '#4e9a3a' : '#e84a3a';
    ctx.font = '800 40px ' + FONT;
    ctx.fillText(state.won ? 'A GOLDEN HARVEST!' : 'The garden rests…', 640, 222);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 19px ' + FONT;
    ctx.fillText(`Final score: ${state.score} coins`, 640, 268);
    ctx.fillText(`Best score: ${Math.max(best, state.score)}`, 640, 298);
    let total = 0;
    for (const key of CROP_ORDER) total += state.harvested[key];
    ctx.fillText(`Harvested ${total} crops over ${state.day} day${state.day === 1 ? '' : 's'}`, 640, 328);
    const bestCrop = CROP_ORDER.reduce((a, b) => (state.harvested[a] >= state.harvested[b] ? a : b));
    ctx.fillStyle = '#5d4a33';
    ctx.font = '600 16px ' + FONT;
    ctx.fillText(total > 0 ? `Your best crop: ${CROPS[bestCrop].name} (x${state.harvested[bestCrop]})` : 'Plant a seed and try again!', 640, 360);
    ctx.fillStyle = '#e8823a';
    ctx.font = '800 20px ' + FONT;
    ctx.fillText('Click or press Space to play again', 640, 430);
    ctx.fillText('Thanks for tending Sunny Acres!', 640, 470);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, t, mouse) {
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 8;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    const season = SEASONS[Math.min(2, Math.floor((state.day - 1) / 3))];
    sky(season, t);
    drawPlots(state, screen, t, mouse.hoverPlot);
    drawHud(state, 40 + (state.day - 1) * 35, t);
    drawBottomBar(state, t);
    drawFx(state);
    if (screen === SCREEN_PLAY && state.tool === 1 && mouse.inside) {
      drawWateringCan(ctx, mouse.x, mouse.y - 6, state.pourT > 0);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best, t);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_DAY_END) drawDayEnd(state);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw };
}
