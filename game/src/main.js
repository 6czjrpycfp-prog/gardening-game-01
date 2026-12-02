// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, day-end report, and game over.
//
// ?seed=N fixes the random pattern. ?shot=cover|title|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?selftest=1 runs the rules headlessly and writes the result into the title.
import { BEST_KEY, CROP_ORDER, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY_END, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PEST, EVENT_PLANT, EVENT_SHOO, EVENT_SPROUT, EVENT_WATER, EVENT_WEED, EVENT_BEE, EVENT_BUY, plotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_DAY_END, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, hitRegions } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000, { ...scene.mouse });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Headless rules check: plays the game through its real methods and reports in the title. */
function runSelfTest() {
  const results = [];
  function check(name, ok) { results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`); }
  try {
    const w = createWorld(createRandom(7));
    const s = w.state;
    // Keep pests and weeds out of the planting tests (they are tested on their own below).
    s.aphidT = 9999; s.rabbitT = 9999; s.weedT = 9999;
    check('starts with 6 carrot seeds', s.seeds.carrot === 6);
    check('starts on day 1, spring', s.day === 1 && w.season() === 'Spring');
    w.state.tool = 0; w.state.selectedCrop = 'carrot';
    check('plant consumes a seed', (w.plantAt(0) & EVENT_PLANT) !== 0 && s.seeds.carrot === 5 && s.plots[0].crop === 'carrot');
    check('cannot plant twice on a plot', (w.plantAt(0) & EVENT_ERROR) !== 0);
    check('water fills the plot', (w.waterAt(0) & EVENT_WATER) !== 0 && s.plots[0].water === 1);
    let steps = 0;
    while (s.plots[0].stage < 3 && steps < 60 * 120) {
      if (s.plots[0].water < 0.5) w.waterAt(0);
      w.step(STEP);
      steps += 1;
    }
    check('crop ripens with watering', s.plots[0].stage === 3);
    const coinsBefore = s.coins;
    w.state.tool = 2;
    check('harvest pays the crop value', (w.harvestAt(0) & EVENT_HARVEST) !== 0 && s.coins === coinsBefore + 6);
    check('harvest counted', s.harvested.carrot === 1);
    // Combo: plant and ripen two more, harvest inside the window.
    w.state.tool = 0;
    w.plantAt(1); w.plantAt(2);
    steps = 0;
    while ((s.plots[1].stage < 3 || s.plots[2].stage < 3) && steps < 60 * 120) {
      for (const i of [1, 2]) if (s.plots[i].water < 0.5 && s.plots[i].stage < 3) w.waterAt(i);
      w.step(STEP);
      steps += 1;
    }
    w.state.tool = 2;
    w.harvestAt(1);
    const c1 = s.coins;
    w.harvestAt(2);
    check('combo multiplies the second harvest', s.coins === c1 + 12 && s.combo === 2);
    // Seeds: buying costs coins and adds 3.
    const coins2 = s.coins;
    check('buy seeds', (w.buySeeds('tomato') & EVENT_BUY) !== 0 && s.seeds.tomato === 7 && s.coins === coins2 - 4);
    check('locked crop cannot be bought early', (w.buySeeds('strawberry') & EVENT_ERROR) !== 0);
    // Pests: force one and shoo it.
    s.plots[3].crop = 'tomato'; s.plots[3].stage = 3; s.plots[3].pest = { kind: 'aphid', t: 5 };
    check('shoo pest pays 2 coins', (w.act(3) & EVENT_SHOO) !== 0 && s.plots[3].pest === null);
    // Weeds block planting until pulled.
    s.plots[4].weed = true;
    w.state.tool = 0;
    check('weed blocks planting', (w.plantAt(4) & EVENT_ERROR) !== 0);
    check('click pulls the weed', (w.act(4) & EVENT_WEED) !== 0 && s.plots[4].weed === false);
    // Day end, seasons and game over run on a fresh world, so the clock starts at zero.
    const w2 = createWorld(createRandom(11));
    const s2 = w2.state;
    s2.aphidT = 9999; s2.rabbitT = 9999; s2.weedT = 9999;
    // Day end: run the clock out with no earnings -> quota missed, heart lost.
    const heartsBefore = s2.hearts;
    let ev = 0;
    steps = 0;
    while (!(ev & EVENT_DAY_END) && steps < 60 * 200) { ev = w2.step(STEP); steps += 1; }
    check('day ends on the clock', (ev & EVENT_DAY_END) !== 0);
    check('missed quota loses a heart', s2.hearts === heartsBefore - 1 && s2.dayReport !== null && s2.dayReport.met === false);
    w2.nextDay();
    check('next day starts clean', s2.day === 2 && s2.dayReport === null && s2.dayTime === 0);
    check('summer starts on day 4', (() => { w2.setDay(4); return w2.season() === 'Summer'; })());
    check('autumn starts on day 7', (() => { w2.setDay(7); return w2.season() === 'Autumn'; })());
    // Losing all hearts ends the game.
    w2.setDay(9);
    s2.hearts = 1;
    s2.dayReport = null; s2.over = false; s2.dayTime = 74.9; s2.earnedToday = 0;
    ev = w2.step(0.2);
    check('last heart ends the game', (ev & EVENT_OVER) !== 0 && s2.over === true && s2.won === false);
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  const summary = failed === 0 ? `SELFTEST PASS ${results.length}/${results.length}` : `SELFTEST FAIL ${results.length - failed}/${results.length}`;
  document.title = `${summary} :: ${results.join(' | ')}`;
  const div = document.createElement('pre');
  div.id = 'selftest';
  div.textContent = `${summary}\n${results.join('\n')}`;
  document.body.appendChild(div);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // A show garden behind the title screen (cleared when a real game starts).
  const showPlan = [
    ['carrot', 3], ['tomato', 2], ['sunflower', 3], ['pumpkin', 1], ['strawberry', 2], ['carrot', 1],
    ['tomato', 3], ['carrot', 2], ['pumpkin', 3], ['sunflower', 1], ['tomato', 1], ['strawberry', 3],
    ['sunflower', 2], ['pumpkin', 2], ['carrot', 3], ['tomato', 3], ['strawberry', 1], ['sunflower', 3],
  ];
  showPlan.forEach(([crop, stage], i) => world.forcePlot(i, crop, stage, 0.8));

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest them ripe. Meet the day quota!');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.won ? `A golden harvest! Final score ${world.state.score}.` : `The garden rests. Final score ${world.state.score}. Best ${best}.`);
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest(world.state.combo);
    if (events & EVENT_SHOO) audio.shoo();
    if (events & EVENT_WEED) audio.weed();
    if (events & EVENT_BUY) audio.buy();
    if (events & EVENT_PEST) audio.pest();
    if (events & EVENT_SPROUT) audio.sprout();
    if (events & EVENT_ERROR) audio.error();
    if (events & EVENT_BEE) audio.click();
  }

  /** A click: HUD packets and tools first, then the plot under the cursor. */
  function handleClick(click) {
    audio.unlock();
    const regions = hitRegions();
    for (const pkt of regions.packets) {
      if (click.x >= pkt.x && click.x < pkt.x + pkt.w && click.y >= pkt.y && click.y < pkt.y + pkt.h) {
        const crop = CROPS[pkt.key];
        if (world.state.day >= crop.unlockDay) {
          const events = world.buySeeds(pkt.key);
          if (events & EVENT_BUY) { world.state.selectedCrop = pkt.key; world.state.tool = 0; audio.buy(); announce(`Bought 3 ${crop.name} seeds.`); }
          else { audio.error(); announce(`Not enough coins for ${crop.name} seeds.`); }
        } else {
          audio.error();
          announce(`${crop.name} unlocks on day ${crop.unlockDay}.`);
        }
        return;
      }
    }
    for (const tool of regions.tools) {
      if (click.x >= tool.x && click.x < tool.x + tool.w && click.y >= tool.y && click.y < tool.y + tool.h) {
        world.state.tool = tool.tool;
        audio.click();
        announce(`${['Seed', 'Water', 'Harvest'][tool.tool]} tool.`);
        return;
      }
    }
    const plot = plotAt(click.x, click.y);
    if (plot !== -1) {
      const events = world.act(plot);
      playSound(events);
      if (events & EVENT_HARVEST) announce(`Harvested! Combo x${world.state.combo}.`);
      else if (events & EVENT_SHOO) announce('Pest shooed! +2 coins.');
      else if (events & EVENT_WEED) announce('Weed pulled.');
      else if (events & EVENT_ERROR) announce('Nothing to do there — pick the right tool.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_DAY_END) {
      if (actions & ACTION_CONFIRM) {
        if (world.state.over) endGame();
        else { world.nextDay(); screen = SCREEN_PLAY; announce(`Day ${world.state.day}. Quota ${world.quota()} coins.`); }
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) { screen = SCREEN_PAUSED; announce('Paused.'); }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
    const toolKeys = input.takeToolKeys();
    for (let i = 0; i < 3; i += 1) {
      if (toolKeys[i] && screen === SCREEN_PLAY) { world.state.tool = i; audio.click(); }
    }
    const seedKeys = input.takeSeedKeys();
    const seedOrder = ['q', 'w', 'e', 'r', 't'];
    seedOrder.forEach((key, i) => {
      if (seedKeys[key] && screen === SCREEN_PLAY) {
        const cropKey = CROP_ORDER[i];
        if (world.state.day >= CROPS[cropKey].unlockDay) {
          world.state.selectedCrop = cropKey;
          world.state.tool = 0;
          audio.click();
        }
      }
    });
  }

  function step() {
    const events = world.step(STEP);
    playSound(events);
    if (events & EVENT_DAY_END) {
      audio.dayEnd(world.state.dayReport.met);
      if (world.state.over) {
        // Let the player read the report first; the over screen follows from it.
        screen = SCREEN_DAY_END;
      } else {
        screen = SCREEN_DAY_END;
      }
      announce(world.state.dayReport.met
        ? `Day ${world.state.dayReport.day} complete! Earned ${world.state.dayReport.earned} coins.`
        : `Day ${world.state.dayReport.day} quota missed. A heart is lost.`);
    }
    if (events & EVENT_OVER && world.state.dayReport === null) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_PLAY) handleClick(click);
      else if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_DAY_END) {
        // A click anywhere starts / continues; HUD clicks on the play screen only.
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
        else if (world.state.over) endGame();
        else { world.nextDay(); screen = SCREEN_PLAY; }
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
      // Particles and floaters still settle on the overlays.
      world.step(0);
    }
    // Hover highlight follows the mouse over the beds.
    const m = input.mouse;
    input.setHoverPlot(screen === SCREEN_PLAY && m.inside ? plotAt(m.x, m.y) : -1);
    renderer.draw(world.state, screen, best, now / 1000, { x: m.x, y: m.y, inside: m.inside, hoverPlot: input.hoverPlot });
  }

  // Leaving the tab pauses a running game rather than letting the sun set unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (params.get('selftest') === '1') runSelfTest();
else if (shot) runShot(shot);
else runGame();
