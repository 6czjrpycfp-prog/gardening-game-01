// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one garden day, and how many days a season (and the whole game) lasts. */
export const DAY_SECONDS = 75;
export const DAYS_PER_SEASON = 3;
export const TOTAL_DAYS = 9;
export const SEASONS = ['Spring', 'Summer', 'Autumn'];
export const HEARTS = 3;

/** Daily coin quota: day 1 starts here and grows by this much each day. */
export const QUOTA = { first: 40, perDay: 35 };

/** The garden: 3 beds of 6 plots. */
export const GRID = { cols: 6, rows: 3, plotW: 168, plotH: 116, gapX: 16, gapY: 18, originX: 86, originY: 132 };

/** Tools the player picks from the belt (keys 1-3). */
export const TOOL_SEED = 0;
export const TOOL_WATER = 1;
export const TOOL_HARVEST = 2;
export const TOOLS = ['Seed', 'Water', 'Harvest'];

/**
 * Crops. cost: coins for 3 seeds. water: pours of the can each growth stage needs.
 * stageTime: seconds of moist soil per stage. value: coins at harvest. unlockDay: first day sold.
 * regrow: after harvest the plant fruits once more on its own. bee: sunflowers call a bee that
 * waters a random thirsty plot.
 */
export const CROPS = {
  carrot:    { name: 'Carrot',    key: 'carrot',    cost: 2, water: 2, stageTime: 6,  value: 6,  unlockDay: 1, regrow: false, bee: false, sprout: '#7ec850', ripe: '#e8823a', seed: '#f2c94c' },
  tomato:    { name: 'Tomato',    key: 'tomato',    cost: 4, water: 3, stageTime: 7,  value: 12, unlockDay: 1, regrow: false, bee: false, sprout: '#5da24a', ripe: '#e84a3a', seed: '#e84a3a' },
  sunflower: { name: 'Sunflower', key: 'sunflower', cost: 5, water: 2, stageTime: 8,  value: 10, unlockDay: 1, regrow: false, bee: true,  sprout: '#6fae4e', ripe: '#f2c94c', seed: '#8a5a2b' },
  pumpkin:   { name: 'Pumpkin',   key: 'pumpkin',   cost: 8, water: 4, stageTime: 9,  value: 22, unlockDay: 3, regrow: false, bee: false, sprout: '#4e8a3a', ripe: '#ef7d1a', seed: '#f5e6c8' },
  strawberry:{ name: 'Strawberry',key: 'strawberry',cost: 6, water: 3, stageTime: 7,  value: 16, unlockDay: 4, regrow: true,  bee: false, sprout: '#5da24a', ripe: '#e83a6b', seed: '#e83a6b' },
};
export const CROP_ORDER = ['carrot', 'tomato', 'sunflower', 'pumpkin', 'strawberry'];

/** Growth stages: 0 seed, 1 sprout, 2 growing, 3 ripe. */
export const STAGE_RIPE = 3;

/** Combo: harvests chained inside this window multiply the payout, up to this. */
export const COMBO_WINDOW = 3.5;
export const COMBO_MAX = 5;

/** Pests and weeds. */
export const PEST = {
  aphidInterval: 16, aphidEatTime: 7, rabbitInterval: 30, rabbitEatTime: 5, shooCoins: 2,
};
export const WEED_INTERVAL = 13;

/** Moisture: watering fills a plot; it dries at this rate per second (Summer is faster). */
export const MOISTURE = { dryRate: 0.055, summerDryRate: 0.11, rainInterval: 9 };

/** The watering can's pour cooldown, so one click is one deliberate pour. */
export const POUR_COOLDOWN = 0.28;

/** How long a ripe crop waits before a pest notices it; autumn doubles pumpkin value. */
export const AUTUMN_PUMPKIN_MULT = 2;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-acres.best';

export const PALETTE = {
  skySpring: '#aee3f5', skySummer: '#ffe9a8', skyAutumn: '#f7c98f',
  grass: '#79b657', grassDark: '#5f9c44', soil: '#6b4a2f', soilDark: '#54371f',
  soilWet: '#4a2f1c', bed: '#8a5a34', hud: '#2c2417', panel: '#fff8e7',
  text: '#2c2417', cream: '#fff8e7', gold: '#f2c94c', red: '#e84a3a', green: '#4e9a3a',
  muted: '#8a7a5f', white: '#ffffff', water: '#4fc3f7', shadow: 'rgba(44,36,23,0.25)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
