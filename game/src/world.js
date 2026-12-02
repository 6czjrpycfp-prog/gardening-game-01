// The garden's rules and state, with no drawing and no browser in it: plots and crops, water
// and growth, seeds and coins, pests and weeds, days and seasons, quotas and combos. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound. Actions (plant,
// water, harvest, shoo, buy) are methods that return their own event flags.
import {
  AUTUMN_PUMPKIN_MULT, COMBO_MAX, COMBO_WINDOW, CROP_ORDER, CROPS, DAY_SECONDS,
  DAYS_PER_SEASON, GRID, HEARTS, MOISTURE, PEST, POUR_COOLDOWN, QUOTA, SEASONS,
  STAGE_RIPE, TOTAL_DAYS, WEED_INTERVAL,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SHOO = 8;
export const EVENT_WEED = 16;
export const EVENT_PEST = 32;
export const EVENT_SPROUT = 64;
export const EVENT_DAY_END = 128;
export const EVENT_OVER = 256;
export const EVENT_ERROR = 512;
export const EVENT_BUY = 1024;
export const EVENT_BEE = 2048;

/** Plot rectangle in logical pixels, for input and drawing. */
export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.originX + col * (GRID.plotW + GRID.gapX),
    y: GRID.originY + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

/** Which plot, if any, holds logical point (x, y). */
export function plotAt(x, y) {
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

function blankPlot() {
  return { crop: null, stage: 0, progress: 0, water: 0, weed: false, pest: null, ripeT: 0, withered: false };
}

export function createWorld(random) {
  const plots = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) plots.push(blankPlot());
  const state = {
    plots, day: 1, dayTime: 0, coins: 12, score: 0, earnedToday: 0, hearts: HEARTS,
    seeds: { carrot: 6, tomato: 4, sunflower: 2, pumpkin: 0, strawberry: 0 },
    harvested: { carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0, strawberry: 0 },
    selectedCrop: 'carrot', tool: 1, combo: 0, comboT: 0, pourT: 0,
    aphidT: PEST.aphidInterval, rabbitT: PEST.rabbitInterval, weedT: WEED_INTERVAL,
    rainT: MOISTURE.rainInterval, beeT: 10, over: false, won: false,
    dayReport: null, particles: [], floaters: [], shake: 0, bee: null,
  };

  function seasonIndex() { return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON)); }
  function season() { return SEASONS[seasonIndex()]; }
  function quota() { return QUOTA.first + (state.day - 1) * QUOTA.perDay; }
  function dryRate() { return season() === 'Summer' ? MOISTURE.summerDryRate : MOISTURE.dryRate; }

  function addParticles(x, y, count, color, speed = 90, up = -60) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y, vx: (random() - 0.5) * speed * 2, vy: up + (random() - 0.5) * speed,
        life: 0, maxLife: 0.5 + random() * 0.5, color, size: 2 + random() * 4,
      });
    }
  }
  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0, maxLife: 1.1 });
  }
  function plotCentre(i) {
    const r = plotRect(i);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  function reset() {
    for (const p of plots) Object.assign(p, blankPlot());
    state.day = 1; state.dayTime = 0; state.coins = 12; state.score = 0; state.earnedToday = 0;
    state.hearts = HEARTS;
    state.seeds = { carrot: 6, tomato: 4, sunflower: 2, pumpkin: 0, strawberry: 0 };
    state.harvested = { carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0, strawberry: 0 };
    state.selectedCrop = 'carrot'; state.tool = 1; state.combo = 0; state.comboT = 0; state.pourT = 0;
    state.aphidT = PEST.aphidInterval; state.rabbitT = PEST.rabbitInterval; state.weedT = WEED_INTERVAL;
    state.rainT = MOISTURE.rainInterval; state.beeT = 10; state.over = false; state.won = false;
    state.dayReport = null; state.particles.length = 0; state.floaters.length = 0; state.shake = 0; state.bee = null;
  }

  function cropValue(key) {
    let v = CROPS[key].value;
    if (season() === 'Autumn' && key === 'pumpkin') v *= AUTUMN_PUMPKIN_MULT;
    return v;
  }

  /** Plant the selected seed on an empty, weed-free plot. */
  function plantAt(i) {
    const p = plots[i];
    if (p.crop !== null || p.weed || p.withered) return EVENT_ERROR;
    const key = state.selectedCrop;
    if (state.seeds[key] <= 0) return EVENT_ERROR;
    state.seeds[key] -= 1;
    p.crop = key; p.stage = 0; p.progress = 0; p.water = 0.25; p.ripeT = 0;
    const c = plotCentre(i);
    addParticles(c.x, c.y + 20, 8, CROPS[key].sprout, 60, -30);
    return EVENT_PLANT;
  }

  /** Pour the can on a planted plot: fills its moisture, feeds one growth stage. */
  function waterAt(i) {
    const p = plots[i];
    if (state.pourT > 0) return 0;
    if (p.crop === null || p.stage >= STAGE_RIPE) return EVENT_ERROR;
    state.pourT = POUR_COOLDOWN;
    p.water = 1;
    const c = plotCentre(i);
    addParticles(c.x, c.y - 10, 14, '#4fc3f7', 70, 40);
    addParticles(c.x, c.y, 6, '#9fdcf7', 50, 10);
    return EVENT_WATER;
  }

  /** Harvest a ripe crop; quick chains build the combo multiplier. */
  function harvestAt(i) {
    const p = plots[i];
    if (p.crop === null || p.stage < STAGE_RIPE) return EVENT_ERROR;
    const key = p.crop;
    if (state.comboT > 0) state.combo = Math.min(COMBO_MAX, state.combo + 1);
    else state.combo = 1;
    state.comboT = COMBO_WINDOW;
    const payout = cropValue(key) * state.combo;
    state.coins += payout;
    state.score += payout;
    state.earnedToday += payout;
    state.harvested[key] += 1;
    const c = plotCentre(i);
    addParticles(c.x, c.y, 18, CROPS[key].ripe, 130, -90);
    addParticles(c.x, c.y, 8, '#f2c94c', 100, -110);
    addFloater(c.x, c.y - 30, `+${payout}${state.combo > 1 ? ` x${state.combo}` : ''}`, '#fff3c4');
    if (CROPS[key].regrow) {
      p.stage = 2; p.progress = 0.4; p.ripeT = 0;
    } else {
      p.crop = null; p.stage = 0; p.progress = 0; p.water = 0.3; p.ripeT = 0;
    }
    return EVENT_HARVEST;
  }

  /** Click a plot with any tool: pull its weed, or shoo the pest on it. */
  function clearAt(i) {
    const p = plots[i];
    if (p.pest !== null) {
      p.pest = null;
      state.coins += PEST.shooCoins;
      state.score += PEST.shooCoins;
      state.earnedToday += PEST.shooCoins;
      const c = plotCentre(i);
      addParticles(c.x, c.y, 10, '#ffffff', 120, -60);
      addFloater(c.x, c.y - 30, `+${PEST.shooCoins} shooed!`, '#ffffff');
      return EVENT_SHOO;
    }
    if (p.weed) {
      p.weed = false;
      const c = plotCentre(i);
      addParticles(c.x, c.y + 10, 8, '#5da24a', 70, -40);
      return EVENT_WEED;
    }
    if (p.withered) {
      p.withered = false;
      return EVENT_WEED;
    }
    return 0;
  }

  /** One click on a plot with the current tool. Pests and weeds are cleared first. */
  function act(i) {
    if (i < 0 || i >= plots.length) return 0;
    const cleared = clearAt(i);
    if (cleared !== 0) return cleared;
    if (state.tool === 0) return plantAt(i);
    if (state.tool === 1) return waterAt(i);
    return harvestAt(i);
  }

  /** Buy 3 seeds of a crop (only once its unlock day has come). */
  function buySeeds(key) {
    const crop = CROPS[key];
    if (state.day < crop.unlockDay) return EVENT_ERROR;
    if (state.coins < crop.cost) return EVENT_ERROR;
    state.coins -= crop.cost;
    state.seeds[key] += 3;
    return EVENT_BUY;
  }

  function spawnAphid() {
    const ripe = [];
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop !== null && plots[i].stage >= STAGE_RIPE && plots[i].pest === null) ripe.push(i);
    }
    if (ripe.length === 0) return 0;
    const i = ripe[Math.floor(random() * ripe.length)];
    plots[i].pest = { kind: 'aphid', t: PEST.aphidEatTime };
    return EVENT_PEST;
  }

  function spawnRabbit() {
    const planted = [];
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop !== null && plots[i].pest === null) planted.push(i);
    }
    if (planted.length === 0) return 0;
    const i = planted[Math.floor(random() * planted.length)];
    plots[i].pest = { kind: 'rabbit', t: PEST.rabbitEatTime };
    return EVENT_PEST;
  }

  function spawnWeed() {
    const empty = [];
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop === null && !plots[i].weed && !plots[i].withered) empty.push(i);
    }
    if (empty.length === 0) return;
    plots[empty[Math.floor(random() * empty.length)]].weed = true;
  }

  /** A sunflower's bee waters the thirstiest planted plot. */
  function beeVisit() {
    const hives = [];
    for (let i = 0; i < plots.length; i += 1) if (plots[i].crop === 'sunflower') hives.push(i);
    if (hives.length === 0) return 0;
    let thirsty = -1;
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop !== null && plots[i].stage < STAGE_RIPE && plots[i].water < 0.5) { thirsty = i; break; }
    }
    if (thirsty === -1) return 0;
    const from = plotCentre(hives[Math.floor(random() * hives.length)]);
    const to = plotCentre(thirsty);
    state.bee = { fx: from.x, fy: from.y, tx: to.x, ty: to.y, t: 0, dur: 0.9 };
    plots[thirsty].water = 1;
    addParticles(to.x, to.y - 10, 8, '#4fc3f7', 60, 30);
    return EVENT_BEE;
  }

  function endDay() {
    const earned = state.earnedToday;
    const met = earned >= quota();
    if (!met) state.hearts -= 1;
    else state.coins += 10; // quota bonus
    state.dayReport = { day: state.day, earned, quota: quota(), met, hearts: state.hearts, bonus: met ? 10 : 0 };
    state.earnedToday = 0;
    state.combo = 0; state.comboT = 0;
    state.over = state.hearts <= 0 || state.day >= TOTAL_DAYS;
    state.won = state.hearts > 0 && state.day >= TOTAL_DAYS;
    return EVENT_DAY_END | (state.over ? EVENT_OVER : 0);
  }

  /** Move to the next day after the day-end report is dismissed. */
  function nextDay() {
    if (state.over) return;
    state.day += 1;
    state.dayTime = 0;
    state.dayReport = null;
    state.aphidT = PEST.aphidInterval * (season() === 'Autumn' ? 0.7 : 1);
    state.rabbitT = PEST.rabbitInterval;
    state.weedT = WEED_INTERVAL;
  }

  /** One fixed step of the garden. */
  function step(dt) {
    let events = 0;
    if (state.over || state.dayReport !== null) {
      updateFx(dt);
      return events;
    }
    state.dayTime += dt;
    if (state.pourT > 0) state.pourT -= dt;
    if (state.comboT > 0) {
      state.comboT -= dt;
      if (state.comboT <= 0) state.combo = 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // Growth: a planted crop drinks while its soil is moist.
    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i];
      if (p.crop === null) continue;
      if (p.water > 0) {
        p.water = Math.max(0, p.water - dryRate() * dt);
        if (p.stage < STAGE_RIPE) {
          p.progress += dt / CROPS[p.crop].stageTime;
          if (p.progress >= 1) {
            p.progress = 0;
            p.stage += 1;
            events |= EVENT_SPROUT;
            const c = plotCentre(i);
            addParticles(c.x, c.y, 6, '#b8e986', 50, -40);
            if (p.stage >= STAGE_RIPE) p.ripeT = 0;
          }
        } else {
          p.ripeT += dt;
        }
      }
    }

    // Pests.
    state.aphidT -= dt;
    if (state.aphidT <= 0) {
      events |= spawnAphid();
      state.aphidT = PEST.aphidInterval * (season() === 'Autumn' ? 0.7 : 1);
    }
    state.rabbitT -= dt;
    if (state.rabbitT <= 0) {
      events |= spawnRabbit();
      state.rabbitT = PEST.rabbitInterval;
    }
    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i];
      if (p.pest === null) continue;
      p.pest.t -= dt;
      if (p.pest.t <= 0) {
        // The pest eats the crop and leaves a withered plot.
        const c = plotCentre(i);
        addParticles(c.x, c.y, 12, '#8a7a5f', 80, -30);
        p.crop = null; p.stage = 0; p.progress = 0; p.withered = true; p.pest = null;
        state.shake = 0.5;
        state.combo = 0; state.comboT = 0;
        events |= EVENT_PEST;
      }
    }

    // Weeds on empty plots.
    state.weedT -= dt;
    if (state.weedT <= 0) { spawnWeed(); state.weedT = WEED_INTERVAL; }

    // Spring rain waters a random dry plot.
    if (season() === 'Spring') {
      state.rainT -= dt;
      if (state.rainT <= 0) {
        state.rainT = MOISTURE.rainInterval;
        const dry = [];
        for (let i = 0; i < plots.length; i += 1) {
          if (plots[i].crop !== null && plots[i].water < 0.6) dry.push(i);
        }
        if (dry.length > 0) {
          const i = dry[Math.floor(random() * dry.length)];
          plots[i].water = 1;
          const c = plotCentre(i);
          addParticles(c.x, c.y - 20, 6, '#4fc3f7', 40, 60);
        }
      }
    }

    // Sunflower bees.
    state.beeT -= dt;
    if (state.beeT <= 0) {
      events |= beeVisit();
      state.beeT = 10;
    }

    updateFx(dt);
    if (state.dayTime >= DAY_SECONDS) events |= endDay();
    return events;
  }

  function updateFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
      if (pt.life >= pt.maxLife) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life += dt;
      f.y -= 34 * dt;
      if (f.life >= f.maxLife) state.floaters.splice(i, 1);
    }
    if (state.bee !== null) {
      state.bee.t += dt;
      if (state.bee.t >= state.bee.dur) state.bee = null;
    }
  }

  // ---- staging helpers for screenshots (used by shots.js only) ----
  function forcePlot(i, crop, stage, water = 1) {
    const p = plots[i];
    p.crop = crop; p.stage = stage; p.progress = stage >= STAGE_RIPE ? 0 : 0.5;
    p.water = water; p.weed = false; p.pest = null; p.ripeT = 0; p.withered = false;
  }
  function setDay(d) { state.day = d; state.dayTime = 12; }
  function setCoins(n) { state.coins = n; }
  function setScore(n) { state.score = n; }

  reset();
  return {
    state, reset, step, act, plantAt, waterAt, harvestAt, buySeeds,
    season, seasonIndex, quota, forcePlot, setDay, setCoins, setScore, nextDay,
  };
}
