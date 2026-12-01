// Verdant Vale — the garden itself: plots, moisture, days, seasons, shop and
// score. No drawing here, no input here: pure rules, so the screenshots stage
// the same game a player plays.

import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, GRID, MOISTURE, RAIN_CHANCE,
  SEASON_BONUS, SEASONS, START, YEAR_DAYS,
} from './config.js';

/** What happened, as a bitmask the loop turns into sounds. */
export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_ERROR = 16;
export const EVENT_DAY = 32;
export const EVENT_RAIN = 64;
export const EVENT_OVER = 128;

/** Growth stages a crop passes through. */
export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_MATURE = 3;

/** Which tool the hand holds: 'water' or a crop id (the seed being planted). */
export const TOOL_WATER = 'water';

/** How many messages the bottom strip keeps. */
const LOG_KEEP = 3;

/** A fresh empty plot. */
function freshPlot() {
  return { crop: null, age: 0, moisture: MOISTURE.start };
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START.coins,
    seeds: { ...START.seeds },
    harvest: {},
    plots: [],
    selected: TOOL_WATER,
    message: '',
    log: [],
    rainedToday: false,
    over: false,
    earned: 0,
    harvestedCount: 0,
    time: 0,
  };
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) state.plots.push(freshPlot());

  function say(text) {
    state.message = text;
    state.log.push(text);
    while (state.log.length > LOG_KEEP) state.log.shift();
  }

  function reset() {
    state.day = 1;
    state.coins = START.coins;
    state.seeds = { ...START.seeds };
    state.harvest = {};
    state.plots = [];
    for (let index = 0; index < GRID.cols * GRID.rows; index += 1) state.plots.push(freshPlot());
    state.selected = TOOL_WATER;
    state.log = [];
    state.rainedToday = false;
    state.over = false;
    state.earned = 0;
    state.harvestedCount = 0;
    state.time = 0;
    say('Welcome to Verdant Vale. Plant seeds, water the beds, harvest at dusk.');
  }

  /** The season today, with its name and favoured crop. */
  function season() {
    return SEASONS[Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON))];
  }

  /** What a crop sells for today (season bonus included). */
  function sellPrice(cropId) {
    const crop = CROPS[cropId];
    const bonus = crop.favSeason === season().name ? SEASON_BONUS : 1;
    return Math.round(crop.sell * bonus);
  }

  /** The coins the harvest basket is worth right now. */
  function harvestValue() {
    let total = 0;
    for (const cropId of Object.keys(state.harvest)) total += state.harvest[cropId] * sellPrice(cropId);
    return total;
  }

  /** Score: purse plus basket. */
  function score() {
    return state.coins + harvestValue();
  }

  /** A plot's growth stage, or -1 when it holds nothing. */
  function stageOf(plot) {
    if (!plot.crop) return -1;
    const crop = CROPS[plot.crop];
    if (plot.age >= crop.days) return STAGE_MATURE;
    const fraction = plot.age / crop.days;
    if (plot.age === 0) return STAGE_SEED;
    if (fraction < 0.5) return STAGE_SPROUT;
    return STAGE_GROWING;
  }

  /** Which plot, if any, sits under logical point (x, y). */
  function plotAt(x, y) {
    const col = Math.floor((x - GRID.x) / (GRID.cell + GRID.gap));
    const row = Math.floor((y - GRID.y) / (GRID.cell + GRID.gap));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
    const localX = (x - GRID.x) - col * (GRID.cell + GRID.gap);
    const localY = (y - GRID.y) - row * (GRID.cell + GRID.gap);
    if (localX > GRID.cell || localY > GRID.cell) return -1;
    return row * GRID.cols + col;
  }

  /** Plant the selected seed in a plot. */
  function plant(index) {
    const plot = state.plots[index];
    const cropId = state.selected;
    if (plot.crop) {
      say('That bed is already planted.');
      return EVENT_ERROR;
    }
    if (cropId === TOOL_WATER || !CROPS[cropId]) {
      say('Pick a seed first (keys 1-5, or click a seed in the shop).');
      return EVENT_ERROR;
    }
    if ((state.seeds[cropId] ?? 0) <= 0) {
      say(`No ${CROPS[cropId].name} seeds left — buy more in the shop.`);
      return EVENT_ERROR;
    }
    state.seeds[cropId] -= 1;
    plot.crop = cropId;
    plot.age = 0;
    say(`Planted ${CROPS[cropId].name}. Water it so it grows.`);
    return EVENT_PLANT;
  }

  /** Soak a plot with the watering can. */
  function water(index) {
    const plot = state.plots[index];
    const before = plot.moisture;
    plot.moisture = Math.min(100, plot.moisture + MOISTURE.waterGain);
    if (before >= 100) {
      say('That soil is already soaked.');
      return EVENT_ERROR;
    }
    say(plot.crop ? `Watered the ${CROPS[plot.crop].name}.` : 'Watered the bare soil.');
    return EVENT_WATER;
  }

  /** Pick a mature crop into the harvest basket. */
  function harvestPlot(index) {
    const plot = state.plots[index];
    if (!plot.crop || stageOf(plot) !== STAGE_MATURE) {
      say('Nothing ripe in that bed yet.');
      return EVENT_ERROR;
    }
    const cropId = plot.crop;
    state.harvest[cropId] = (state.harvest[cropId] ?? 0) + 1;
    state.harvestedCount += 1;
    plot.crop = null;
    plot.age = 0;
    const bonus = CROPS[cropId].favSeason === season().name ? ' (season bonus!)' : '';
    say(`Harvested a ${CROPS[cropId].name}${bonus} — worth ${sellPrice(cropId)} coins.`);
    return EVENT_HARVEST;
  }

  /** Click a plot: ripe crops are picked, otherwise the held tool is used. */
  function clickPlot(index) {
    const plot = state.plots[index];
    if (plot.crop && stageOf(plot) === STAGE_MATURE) return harvestPlot(index);
    if (state.selected === TOOL_WATER) return water(index);
    return plant(index);
  }

  /** Buy one seed of a crop from the shop. */
  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!crop) return EVENT_ERROR;
    if (state.coins < crop.cost) {
      say(`Not enough coins for ${crop.name} seeds (need ${crop.cost}).`);
      return EVENT_ERROR;
    }
    state.coins -= crop.cost;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
    say(`Bought a ${crop.name} seed for ${crop.cost} coins.`);
    return EVENT_COIN;
  }

  /** Sell the whole harvest basket at today's prices. */
  function sellAll() {
    const value = harvestValue();
    if (value <= 0) {
      say('The harvest basket is empty — nothing to sell.');
      return EVENT_ERROR;
    }
    state.coins += value;
    state.earned += value;
    state.harvest = {};
    say(`Sold the harvest for ${value} coins.`);
    return EVENT_COIN;
  }

  /** End the day: rain, growth on watered beds, soil drying, new season. */
  function endDay() {
    if (state.over) return EVENT_NONE;
    let events = EVENT_DAY;
    state.rainedToday = random.chance(RAIN_CHANCE);
    if (state.rainedToday) {
      for (const plot of state.plots) plot.moisture = Math.min(100, plot.moisture + MOISTURE.rainGain);
      events |= EVENT_RAIN;
    }
    let grew = 0;
    let thirsty = 0;
    for (const plot of state.plots) {
      if (plot.crop) {
        if (plot.moisture >= MOISTURE.growthFloor && plot.age < CROPS[plot.crop].days) {
          plot.age += 1;
          grew += 1;
        } else if (plot.moisture < MOISTURE.growthFloor) {
          thirsty += 1;
        }
      }
      plot.moisture = Math.max(0, plot.moisture - MOISTURE.dailyLoss);
    }
    state.day += 1;
    if (state.day > YEAR_DAYS) {
      state.over = true;
      say(`The year is over. Final score ${score()} — ${state.harvestedCount} crops harvested, ${state.earned} coins earned selling.`);
      return events | EVENT_OVER;
    }
    const parts = [`Day ${state.day} of ${YEAR_DAYS} — ${season().name}.`];
    if (state.rainedToday) parts.push('Rain watered every bed.');
    if (grew > 0) parts.push(`${grew} crop${grew === 1 ? '' : 's'} grew.`);
    if (thirsty > 0) parts.push(`${thirsty} bed${thirsty === 1 ? ' is' : 's are'} too dry to grow — water them.`);
    say(parts.join(' '));
    return events;
  }

  /** Ambient time only: clouds drift and leaves sway; the rules move on clicks and days. */
  function step(dt) {
    state.time += dt;
    return EVENT_NONE;
  }

  reset();
  return {
    state, reset, season, sellPrice, harvestValue, score, stageOf, plotAt,
    plant, water, harvestPlot, clickPlot, buySeed, sellAll, endDay, step,
  };
}
