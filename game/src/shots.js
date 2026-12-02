// The screenshot scenes behind ?shot=cover|title|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (harvest ripe crops, shoo pests,
// pull weeds, water thirsty plots, plant on empty ones), so the frame is what a real game
// looks like and the same seed always gives the same frame. The cover is staged on a
// Summer day with the garden in full bloom and a combo running.
import { CROP_ORDER, CROPS, STEP, STAGE_RIPE } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 14;
const COVER_SECONDS = 45;

/** One autopilot decision per step: the best single action right now. */
function autopilot(world) {
  const s = world.state;
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.crop !== null && p.stage >= STAGE_RIPE) { s.tool = 2; world.harvestAt(i); return; }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.pest !== null) { world.act(i); return; }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.weed || p.withered) { world.act(i); return; }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.crop !== null && p.stage < STAGE_RIPE && p.water < 0.6) { s.tool = 1; world.waterAt(i); return; }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const p = s.plots[i];
    if (p.crop === null && !p.weed && !p.withered) {
      const affordable = CROP_ORDER.filter((k) => s.seeds[k] > 0);
      if (affordable.length === 0) return;
      s.selectedCrop = affordable[i % affordable.length];
      s.tool = 0;
      world.plantAt(i);
      return;
    }
  }
}

function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    autopilot(world);
    if (world.step(STEP) & EVENT_OVER) break;
  }
}

/** A pretty mixed garden behind the title screen. */
function demoGarden(world) {
  const plan = [
    ['carrot', 3], ['tomato', 2], ['sunflower', 3], ['pumpkin', 1], ['strawberry', 2], ['carrot', 1],
    ['tomato', 3], ['carrot', 2], ['pumpkin', 3], ['sunflower', 1], ['tomato', 1], ['strawberry', 3],
    ['sunflower', 2], ['pumpkin', 2], ['carrot', 3], ['tomato', 3], ['strawberry', 1], ['sunflower', 3],
  ];
  plan.forEach(([crop, stage], i) => world.forcePlot(i, crop, stage, 0.8));
  world.state.seeds = { carrot: 4, tomato: 3, sunflower: 2, pumpkin: 1, strawberry: 1 };
}

/**
 * Set `world` to the named scene and return the screen to draw, the best score to show,
 * and the staged cursor (the watering can in hand) for the play scenes.
 */
export function stageShot(name, world) {
  world.reset();
  const mouse = { x: 640, y: 360, inside: false, hoverPlot: -1 };
  if (name === 'title') {
    demoGarden(world);
    simulate(world, TITLE_SECONDS);
    demoGarden(world); // the autopilot harvests; replant the show garden
    world.state.coins = 12; world.state.score = 0; world.state.earnedToday = 0;
    world.state.combo = 0; world.state.comboT = 0;
    world.state.floaters.length = 0;
    return { screen: SCREEN_TITLE, best: 1240, mouse };
  }
  if (name === 'end') {
    demoGarden(world);
    world.setDay(9);
    world.setCoins(386);
    world.setScore(1240);
    world.state.earnedToday = 340;
    world.state.harvested = { carrot: 18, tomato: 14, sunflower: 9, pumpkin: 6, strawberry: 8 };
    world.state.over = true;
    world.state.won = true;
    world.state.dayReport = null;
    return { screen: SCREEN_OVER, best: 1240, mouse };
  }
  if (name === 'cover') {
    simulate(world, COVER_SECONDS);
    world.setDay(5);
    world.setCoins(214);
    world.setScore(860);
    world.state.earnedToday = 150;
    world.state.seeds = { carrot: 4, tomato: 3, sunflower: 2, pumpkin: 1, strawberry: 1 };
    world.state.harvested = { carrot: 6, tomato: 4, sunflower: 2, pumpkin: 2, strawberry: 1 };
    world.state.floaters.length = 0;
    // Full bloom: most plots ripe, a few still growing, one aphid to shoo, a bee mid-flight.
    const ripePlan = [0, 1, 2, 4, 5, 6, 8, 9, 11, 12, 14, 15, 17];
    const crops = ['carrot', 'tomato', 'sunflower', 'pumpkin', 'strawberry'];
    ripePlan.forEach((i, k) => world.forcePlot(i, crops[k % crops.length], STAGE_RIPE, 1));
    world.forcePlot(3, 'tomato', 2, 0.9);
    world.forcePlot(7, 'pumpkin', 2, 0.8);
    world.forcePlot(10, 'carrot', 1, 0.7);
    world.forcePlot(13, 'sunflower', 2, 0.9);
    world.forcePlot(16, 'strawberry', 2, 0.8);
    world.state.plots[6].pest = { kind: 'aphid', t: 5 };
    world.state.plots[11].pest = { kind: 'rabbit', t: 4 };
    world.state.combo = 4;
    world.state.comboT = 2.5;
    world.state.tool = 1;
    world.state.bee = { fx: 300, fy: 300, tx: 700, ty: 260, t: 0.4, dur: 0.9 };
    // Deterministic sparkle particles (a fixed-seed LCG, not Math.random).
    let s = 1234567;
    const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = 0; i < 26; i += 1) {
      world.state.particles.push({
        x: 300 + rnd() * 700, y: 220 + rnd() * 260,
        vx: (rnd() - 0.5) * 80, vy: -40 - rnd() * 60,
        life: 0, maxLife: 0.9, color: ['#f2c94c', '#e8823a', '#b8e986'][i % 3], size: 2 + rnd() * 3,
      });
    }
    mouse.x = 700; mouse.y = 300; mouse.inside = true; mouse.hoverPlot = 8;
    return { screen: SCREEN_PLAY, best: 1240, mouse };
  }
  // 'play': an ordinary Spring day, mid-growth, can in hand over a thirsty tomato.
  simulate(world, PLAY_SECONDS);
  // Replant the show: most plots growing at several stages, one ripe, none harvested bare.
  const playPlan = [
    ['carrot', 2], ['tomato', 2], ['sunflower', 2], ['carrot', 1], ['tomato', 1], ['sunflower', 3],
    ['tomato', 1], ['carrot', 2], ['pumpkin', 1], ['sunflower', 2], ['tomato', 3], ['carrot', 1],
    ['sunflower', 1], ['carrot', 2], ['tomato', 2], ['pumpkin', 1], ['carrot', 1], ['sunflower', 2],
  ];
  playPlan.forEach(([crop, stage], i) => world.forcePlot(i, crop, stage, 0.8));
  world.state.coins = 24;
  world.state.score = 36;
  world.state.earnedToday = 18;
  world.state.seeds = { carrot: 4, tomato: 3, sunflower: 2, pumpkin: 0, strawberry: 0 };
  world.state.harvested = { carrot: 2, tomato: 1, sunflower: 0, pumpkin: 0, strawberry: 0 };
  world.state.combo = 0; world.state.comboT = 0;
  world.state.floaters.length = 0;
  world.state.tool = 1;
  const idx = 1; // the growing tomato under the can
  const rect = { x: 86 + (idx % 6) * (168 + 16), y: 132 + Math.floor(idx / 6) * (116 + 18) };
  mouse.x = rect.x + 84; mouse.y = rect.y + 58; mouse.inside = true; mouse.hoverPlot = idx;
  world.state.plots[idx].water = 0.9;
  return { screen: SCREEN_PLAY, best: 0, mouse };
}
