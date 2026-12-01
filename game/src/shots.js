// Verdant Vale — the screenshot scenes behind ?shot=cover|planting|harvest|season.
// Each one plays the real rules forward from a fresh world for a fixed number
// of days, steered by a small scripted gardener, so the frame is what a short
// game really looks like and the same seed always gives the same frame.

import { CROP_ORDER } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { TOOL_WATER } from './world.js';

/** Plant a crop in a bed, then water it, using the world's own rules. */
function plantAndWater(world, index, cropId) {
  world.state.selected = cropId;
  world.clickPlot(index);
  world.state.selected = TOOL_WATER;
  world.clickPlot(index);
}

/** Water every planted bed directly (not via click: a click would pick a ripe crop), then end the day. */
function tendDay(world) {
  for (let index = 0; index < world.state.plots.length; index += 1) {
    if (world.state.plots[index].crop) world.water(index);
  }
  world.endDay();
}

/**
 * A lively garden for the title screen: a fixed mixed bed, staged directly so
 * the title always opens on crops at several stages.
 */
export function stageDemo(world) {
  world.reset();
  const plan = [
    [0, 'radish', 2], [1, 'carrot', 2], [2, 'tomato', 3], [3, 'sunflower', 4], [4, 'pumpkin', 5],
    [5, 'radish', 1], [6, 'carrot', 3], [7, 'tomato', 1], [8, 'sunflower', 2], [9, 'pumpkin', 3],
    [10, 'radish', 0], [11, 'carrot', 1], [13, 'tomato', 4], [14, 'sunflower', 5],
  ];
  for (const [index, cropId, age] of plan) {
    const plot = world.state.plots[index];
    plot.crop = cropId;
    plot.age = age;
    plot.moisture = 45 + ((index * 37) % 50);
  }
  world.state.selected = TOOL_WATER;
}

/**
 * Set `world` to the named scene (cover, planting, harvest or season; any other
 * name is cover) and return the screen to draw over it and the best score.
 */
export function stageShot(name, world) {
  world.reset();
  // The scripted gardener starts with a full pouch: the scenes stage the game
  // at its best, and the planting itself still runs the real rules.
  for (const cropId of CROP_ORDER) world.state.seeds[cropId] = 10;
  world.state.coins = 80;
  if (name === 'planting') {
    plantAndWater(world, 0, 'radish');
    plantAndWater(world, 1, 'carrot');
    plantAndWater(world, 2, 'tomato');
    plantAndWater(world, 3, 'sunflower');
    plantAndWater(world, 4, 'pumpkin');
    world.buySeed('sunflower');
    world.buySeed('pumpkin');
    world.state.selected = 'tomato';
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'harvest') {
    for (let index = 0; index < 20; index += 1) plantAndWater(world, index, CROP_ORDER[index % 3]);
    for (let day = 0; day < 4; day += 1) tendDay(world);
    world.clickPlot(0);
    world.clickPlot(1);
    world.clickPlot(5);
    world.sellAll();
    world.state.selected = TOOL_WATER;
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'season') {
    // Autumn, day 15: pumpkins sown on day 1 stand mature, late radishes and
    // carrots still growing — the season bonus in plain sight.
    for (const index of [0, 1, 2, 5, 6, 7]) plantAndWater(world, index, 'pumpkin');
    for (const index of [3, 4, 8, 9]) plantAndWater(world, index, 'sunflower');
    for (let day = 1; day <= 14; day += 1) {
      if (day === 10) {
        for (const index of [10, 11, 12, 13]) plantAndWater(world, index, 'radish');
      }
      if (day === 12) {
        for (const index of [15, 16, 17, 18]) plantAndWater(world, index, 'carrot');
      }
      tendDay(world);
    }
    world.state.selected = TOOL_WATER;
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  // Cover: four days of tending a full garden, so the beds hold every growth stage at once.
  for (let index = 0; index < 20; index += 1) plantAndWater(world, index, CROP_ORDER[index % CROP_ORDER.length]);
  for (let day = 0; day < 4; day += 1) tendDay(world);
  world.state.selected = TOOL_WATER;
  return { screen: SCREEN_PLAY, best: world.score() };
}
