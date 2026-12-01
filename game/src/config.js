// Verdant Vale — every tuning number, crop and colour in one place.
// The garden is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The bed grid: 5 columns by 4 rows of plots. */
export const GRID = { cols: 5, rows: 4, x: 48, y: 96, cell: 124, gap: 12 };

/** Right-hand panel (shop, inventory, tools) and bottom message strip. */
export const PANEL = { x: 740, y: 96, width: 492, height: 532 };
export const LOG = { x: 48, y: 636, width: 1184, height: 56 };

/** A year is 4 seasons of 7 days. Day 1 is the first day of Spring. */
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const YEAR_DAYS = DAYS_PER_SEASON * SEASON_COUNT;

export const SEASONS = [
  { name: 'Spring', skyTop: '#9fd8ef', skyBottom: '#e6f6e3', grass: '#79c25e', leaf: '#4da34a', bonus: 'radish' },
  { name: 'Summer', skyTop: '#7ec8f2', skyBottom: '#fdf3c4', grass: '#5fb84a', leaf: '#2f8f3a', bonus: 'tomato' },
  { name: 'Autumn', skyTop: '#f2b879', skyBottom: '#fdeec9', grass: '#c9a13f', leaf: '#c96a2e', bonus: 'pumpkin' },
  { name: 'Winter', skyTop: '#a9c3de', skyBottom: '#eef3f8', grass: '#8fae7d', leaf: '#5d7d5a', bonus: 'carrot' },
];

/**
 * Crops, each on its own schedule: days to mature, seed cost, base sell price,
 * the season that pays a bonus for it, and the colours that make it
 * recognisable at every growth stage.
 */
export const CROPS = {
  radish: {
    name: 'Radish', days: 2, cost: 3, sell: 7, favSeason: 'Spring',
    sprout: '#7ed957', leaf: '#3f9e4d', fruit: '#e84a6b', fruitShape: 'round',
  },
  carrot: {
    name: 'Carrot', days: 3, cost: 4, sell: 10, favSeason: 'Winter',
    sprout: '#7ed957', leaf: '#2f8f3a', fruit: '#f08a1d', fruitShape: 'cone',
  },
  tomato: {
    name: 'Tomato', days: 4, cost: 6, sell: 15, favSeason: 'Summer',
    sprout: '#7ed957', leaf: '#2f7d32', fruit: '#e23b2e', fruitShape: 'round',
  },
  sunflower: {
    name: 'Sunflower', days: 5, cost: 5, sell: 13, favSeason: 'Summer',
    sprout: '#7ed957', leaf: '#3f9e4d', fruit: '#f7c948', fruitShape: 'bloom',
  },
  pumpkin: {
    name: 'Pumpkin', days: 6, cost: 8, sell: 22, favSeason: 'Autumn',
    sprout: '#7ed957', leaf: '#2f8f3a', fruit: '#ef7d1a', fruitShape: 'round',
  },
};

/** Order crops appear in the shop and on the tool bar. */
export const CROP_ORDER = ['radish', 'carrot', 'tomato', 'sunflower', 'pumpkin'];

/** Soil moisture: 0 dry, 100 soaked. */
export const MOISTURE = {
  start: 55,
  waterGain: 60,
  rainGain: 45,
  dailyLoss: 25,
  /** A plot drier than this at dusk does not grow that day. */
  growthFloor: 30,
};

/** Chance of rain when a day ends (0-1). Rain waters every plot. */
export const RAIN_CHANCE = 0.25;

/** Sell bonus (x1.5) when a crop is harvested in its favoured season. */
export const SEASON_BONUS = 1.5;

/** Starting purse and seed pouch. */
export const START = { coins: 24, seeds: { radish: 3, carrot: 2, tomato: 0, sunflower: 0, pumpkin: 0 } };

/** Keys: 1-5 pick a seed, W the watering can, H help, Enter ends the day. */
export const KEYS = { water: 'w', help: 'h', endDay: 'Enter' };

export const PALETTE = {
  soilDry: '#8a5f3c',
  soilWet: '#5d3f27',
  soilEdge: '#4a2f1d',
  bedWood: '#a9805a',
  panel: '#fff8e7',
  panelEdge: '#d9c39a',
  text: '#4a3220',
  muted: '#8a7355',
  gold: '#b8860b',
  button: '#5da24a',
  buttonEdge: '#3f7a32',
  buttonText: '#ffffff',
  danger: '#c0392b',
  rain: '#7fb3d5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'verdant-vale.best';
