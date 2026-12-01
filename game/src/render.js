// Verdant Vale — everything the eye sees: sky, beds, crops at every stage, the
// shop, the season calendar and the screens. The game state is read, never
// changed, here.

import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD, FONT, GRID, LOG, PALETTE, PANEL,
  SEASONS, YEAR_DAYS,
} from './config.js';
import { STAGE_GROWING, STAGE_MATURE, STAGE_SEED, STAGE_SPROUT, TOOL_WATER } from './world.js';

/** The four screens the game moves between. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SHOP_TOP = 138;
const SHOP_ROW = 36;
const TOOL_TOP = 352;
const TOOL_WIDTH = 70;
const TOOL_GAP = 8;
const TOOL_HEIGHT = 52;
const END_DAY_RECT = { x: 754, y: 560, width: 464, height: 56 };
const SELL_RECT = { x: 1060, y: 440, width: 158, height: 40 };

/** Mix two hex colours by `t` (0 = first, 1 = second). */
function mix(hexA, hexB, t) {
  const a = Number.parseInt(hexA.slice(1), 16);
  const b = Number.parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    view = {
      scale,
      offsetX: (width - FIELD.width * scale) / 2,
      offsetY: (height - FIELD.height * scale) / 2,
      dpr,
    };
  }

  /** A pointer position in client pixels, as garden coordinates, or null outside. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - view.offsetX) / view.scale;
    const y = (clientY - rect.top - view.offsetY) / view.scale;
    if (x < 0 || y < 0 || x > FIELD.width || y > FIELD.height) return null;
    return { x, y };
  }

  function shopRect(index) {
    return { x: PANEL.x + 14, y: SHOP_TOP + index * SHOP_ROW, width: PANEL.width - 28, height: SHOP_ROW - 4 };
  }

  function toolRect(index) {
    return { x: PANEL.x + 14 + index * (TOOL_WIDTH + TOOL_GAP), y: TOOL_TOP, width: TOOL_WIDTH, height: TOOL_HEIGHT };
  }

  function inside(rect, x, y) {
    return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
  }

  /**
   * What a click at logical (x, y) hits: a plot, the End Day button, the Sell
   * button, a shop row, a tool button, or nothing.
   */
  function hitTest(state, x, y) {
    if (inside(END_DAY_RECT, x, y)) return { kind: 'endDay' };
    if (inside(SELL_RECT, x, y)) return { kind: 'sell' };
    for (let index = 0; index < CROP_ORDER.length; index += 1) {
      if (inside(shopRect(index), x, y)) return { kind: 'shop', crop: CROP_ORDER[index] };
    }
    const tools = [TOOL_WATER, ...CROP_ORDER];
    for (let index = 0; index < tools.length; index += 1) {
      if (inside(toolRect(index), x, y)) return { kind: 'tool', tool: tools[index] };
    }
    const col = Math.floor((x - GRID.x) / (GRID.cell + GRID.gap));
    const row = Math.floor((y - GRID.y) / (GRID.cell + GRID.gap));
    if (col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows) {
      const localX = (x - GRID.x) - col * (GRID.cell + GRID.gap);
      const localY = (y - GRID.y) - row * (GRID.cell + GRID.gap);
      if (localX <= GRID.cell && localY <= GRID.cell) return { kind: 'plot', index: row * GRID.cols + col };
    }
    return null;
  }

  function seasonOf(state) {
    return SEASONS[Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON))];
  }

  function drawSky(state) {
    const season = seasonOf(state);
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, season.skyTop);
    gradient.addColorStop(1, season.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Drifting clouds, placed by the ambient clock so a still garden still breathes.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let index = 0; index < 3; index += 1) {
      const cx = ((state.time * (6 + index * 3) + index * 430) % 1400) - 60;
      const cy = 34 + index * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 46, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, cy + 4, 34, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 32, cy + 5, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass the beds sit on.
    ctx.fillStyle = season.grass;
    roundRect(ctx, 36, 88, 1200, 544, 18);
    ctx.fill();
    // Rain, when the last day ended wet.
    if (state.rainedToday) {
      ctx.strokeStyle = 'rgba(127,179,213,0.55)';
      ctx.lineWidth = 2;
      for (let index = 0; index < 24; index += 1) {
        const x = (index * 53 + state.time * 40) % 1280;
        ctx.beginPath();
        ctx.moveTo(x, 90 + ((index * 37) % 500));
        ctx.lineTo(x - 8, 106 + ((index * 37) % 500));
        ctx.stroke();
      }
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    roundRect(ctx, 36, 8, 1200, 72, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Verdant Vale', 52, 44);
    // The season calendar: four seasons, seven day-dots each, today in gold.
    const calendarX = 330;
    for (let s = 0; s < SEASONS.length; s += 1) {
      const blockX = calendarX + s * 122;
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = s === Math.floor((state.day - 1) / DAYS_PER_SEASON) ? PALETTE.gold : PALETTE.muted;
      ctx.textAlign = 'center';
      ctx.fillText(SEASONS[s].name, blockX + 55, 24);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNumber = s * DAYS_PER_SEASON + d + 1;
        const dotX = blockX + 8 + d * 15;
        const dotY = 52;
        if (dayNumber < state.day) {
          ctx.fillStyle = '#5da24a';
          ctx.beginPath();
          ctx.arc(dotX, dotY, 5.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (dayNumber === state.day) {
          ctx.fillStyle = '#f7c948';
          ctx.beginPath();
          ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = PALETTE.text;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.strokeStyle = PALETTE.muted;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${Math.min(state.day, YEAR_DAYS)} / ${YEAR_DAYS}`, calendarX + 4 * 122 + 8, 52);
    // Purse: a gold coin and the count, with the score beneath.
    const coinX = 1150;
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.arc(coinX, 34, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('C', coinX, 35);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(state.coins), coinX + 20, 35);
    ctx.font = `400 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Score ${state.coins + basketValue(state)}`, coinX - 12, 62);
  }

  function basketValue(state) {
    let total = 0;
    for (const cropId of Object.keys(state.harvest)) {
      const crop = CROPS[cropId];
      const bonus = crop.favSeason === seasonOf(state).name ? 1.5 : 1;
      total += state.harvest[cropId] * Math.round(crop.sell * bonus);
    }
    return total;
  }

  function drawCrop(plot, cx, cy, sway) {
    const crop = CROPS[plot.crop];
    const stage = plot.stage;
    ctx.save();
    ctx.translate(cx + sway, cy);
    if (stage === STAGE_SEED) {
      ctx.fillStyle = '#3a2a18';
      for (const [dx, dy] of [[-10, 4], [8, -2], [0, 8]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage === STAGE_SPROUT) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -6);
      ctx.stroke();
      ctx.fillStyle = crop.sprout;
      ctx.beginPath();
      ctx.ellipse(-9, -8, 10, 5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(9, -8, 10, 5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === STAGE_GROWING) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, -14);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      for (const [dx, dy, angle] of [[-16, -10, -0.6], [16, -10, 0.6], [0, -20, 0]]) {
        ctx.beginPath();
        ctx.ellipse(dx, dy, 13, 7, angle, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Mature: a full plant and its fruit, shaped per crop.
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -18);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      for (const [dx, dy, angle] of [[-18, -12, -0.6], [18, -12, 0.6], [0, -24, 0]]) {
        ctx.beginPath();
        ctx.ellipse(dx, dy, 14, 7, angle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      if (crop.fruitShape === 'cone') {
        ctx.beginPath();
        ctx.moveTo(-9, 2);
        ctx.lineTo(9, 2);
        ctx.lineTo(0, 22);
        ctx.closePath();
        ctx.fill();
      } else if (crop.fruitShape === 'bloom') {
        for (let petal = 0; petal < 8; petal += 1) {
          const angle = (petal / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(angle) * 13, -30 + Math.sin(angle) * 13, 8, 5, angle, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7a4a21';
        ctx.beginPath();
        ctx.arc(0, -30, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (const [dx, dy, radius] of [[-12, -30, 8], [10, -26, 9], [0, -14, 7]]) {
          ctx.beginPath();
          ctx.arc(dx, dy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawBeds(state, hover) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const col = index % GRID.cols;
      const row = Math.floor(index / GRID.cols);
      const x = GRID.x + col * (GRID.cell + GRID.gap);
      const y = GRID.y + row * (GRID.cell + GRID.gap);
      ctx.fillStyle = PALETTE.bedWood;
      roundRect(ctx, x - 4, y - 4, GRID.cell + 8, GRID.cell + 8, 10);
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.soilDry, PALETTE.soilWet, plot.moisture / 100);
      roundRect(ctx, x, y, GRID.cell, GRID.cell, 8);
      ctx.fill();
      // Moisture bar along the bed's foot.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 8, y + GRID.cell - 12, GRID.cell - 16, 5);
      ctx.fillStyle = '#6db7e8';
      ctx.fillRect(x + 8, y + GRID.cell - 12, (GRID.cell - 16) * (plot.moisture / 100), 5);
      if (plot.crop) {
        const sway = Math.sin(state.time * 1.8 + index * 1.3) * 2;
        drawCrop({ ...plot, stage: stageOfPlot(state, plot) }, x + GRID.cell / 2, y + GRID.cell / 2 + 8, sway);
      }
      if (hover && hover.plot === index) {
        ctx.strokeStyle = '#f7c948';
        ctx.lineWidth = 3;
        roundRect(ctx, x - 4, y - 4, GRID.cell + 8, GRID.cell + 8, 10);
        ctx.stroke();
      }
    }
  }

  function stageOfPlot(state, plot) {
    if (!plot.crop) return -1;
    const crop = CROPS[plot.crop];
    if (plot.age >= crop.days) return STAGE_MATURE;
    if (plot.age === 0) return STAGE_SEED;
    if (plot.age / crop.days < 0.5) return STAGE_SPROUT;
    return STAGE_GROWING;
  }

  function drawPanel(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const season = seasonOf(state);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Seed Shop', PANEL.x + 14, 122);
    ctx.font = `400 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`${season.name} bonus: ${CROPS[season.bonus].name} pays x1.5`, PANEL.x + PANEL.width - 14, 122);
    for (let index = 0; index < CROP_ORDER.length; index += 1) {
      const cropId = CROP_ORDER[index];
      const crop = CROPS[cropId];
      const rect = shopRect(index);
      ctx.fillStyle = index % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0)';
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
      ctx.fill();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(rect.x + 16, rect.y + rect.height / 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(crop.name, rect.x + 32, rect.y + rect.height / 2);
      ctx.font = `400 12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${crop.days} days · sells ${crop.sell}${crop.favSeason === season.name ? ' (+bonus)' : ''}`, rect.x + 118, rect.y + rect.height / 2);
      ctx.font = `700 14px ${FONT}`;
      ctx.fillStyle = state.coins >= crop.cost ? PALETTE.text : PALETTE.danger;
      ctx.textAlign = 'right';
      ctx.fillText(`${crop.cost}c · x${state.seeds[cropId] ?? 0}`, rect.x + rect.width - 10, rect.y + rect.height / 2);
    }
    // Tool bar: the watering can and the five seeds.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Tools — click a bed to use the one in hand', PANEL.x + 14, 338);
    const tools = [TOOL_WATER, ...CROP_ORDER];
    for (let index = 0; index < tools.length; index += 1) {
      const tool = tools[index];
      const rect = toolRect(index);
      const selected = state.selected === tool;
      ctx.fillStyle = selected ? '#dcefc9' : '#ffffff';
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? '#5da24a' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      ctx.fillStyle = tool === TOOL_WATER ? '#6db7e8' : CROPS[tool].fruit;
      ctx.beginPath();
      ctx.arc(rect.x + rect.width / 2, rect.y + 18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(tool === TOOL_WATER ? 'Water' : CROPS[tool].name, rect.x + rect.width / 2, rect.y + 34);
      ctx.font = `400 10px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(tool === TOOL_WATER ? '[W]' : `[${index}]`, rect.x + rect.width / 2, rect.y + 47);
    }
    // Harvest basket and the Sell button.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Harvest Basket', PANEL.x + 14, 428);
    const basket = Object.keys(state.harvest).filter((id) => state.harvest[id] > 0);
    ctx.font = `400 13px ${FONT}`;
    if (basket.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Empty — harvest ripe crops to fill it.', PANEL.x + 14, 452);
    } else {
      for (let index = 0; index < basket.length; index += 1) {
        const cropId = basket[index];
        const crop = CROPS[cropId];
        const bonus = crop.favSeason === season.name ? 1.5 : 1;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(
          `${crop.name} x${state.harvest[cropId]} — ${state.harvest[cropId] * Math.round(crop.sell * bonus)} coins`,
          PANEL.x + 14,
          452 + index * 20,
        );
      }
    }
    const value = basketValue(state);
    ctx.fillStyle = value > 0 ? PALETTE.button : '#b9b09a';
    roundRect(ctx, SELL_RECT.x, SELL_RECT.y, SELL_RECT.width, SELL_RECT.height, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Sell ${value}c`, SELL_RECT.x + SELL_RECT.width / 2, SELL_RECT.y + SELL_RECT.height / 2 + 1);
    // End Day: the big green button.
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, END_DAY_RECT.x, END_DAY_RECT.y, END_DAY_RECT.width, END_DAY_RECT.height, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.buttonEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.buttonText;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('End Day  (Enter)', END_DAY_RECT.x + END_DAY_RECT.width / 2, END_DAY_RECT.y + END_DAY_RECT.height / 2 + 1);
  }

  function drawLog(state) {
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    roundRect(ctx, LOG.x, LOG.y, LOG.width, LOG.height, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lines = state.log.slice(-2);
    for (let index = 0; index < lines.length; index += 1) {
      ctx.fillText(lines[index], LOG.x + 14, LOG.y + 16 + index * 22);
    }
    ctx.font = `400 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText('1-5 seeds · W water · H help · M mute', LOG.x + LOG.width - 14, LOG.y + LOG.height - 12);
  }

  function drawCursor(state, hover) {
    if (!hover || hover.plot === undefined) return;
    const plot = state.plots[hover.plot];
    if (!plot) return;
    const tool = state.selected;
    ctx.save();
    ctx.translate(hover.x, hover.y);
    if (tool === TOOL_WATER) {
      ctx.fillStyle = '#5a8fc7';
      roundRect(ctx, -14, -22, 26, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#5a8fc7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, -16);
      ctx.lineTo(24, -8);
      ctx.stroke();
      ctx.fillStyle = '#6db7e8';
      for (const [dx, dy] of [[22, -2], [27, 2], [24, 7]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (CROPS[tool]) {
      ctx.fillStyle = '#d9a05b';
      roundRect(ctx, -10, -20, 20, 26, 3);
      ctx.fill();
      ctx.fillStyle = CROPS[tool].fruit;
      ctx.beginPath();
      ctx.arc(0, -8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function dimOverlay(alpha) {
    ctx.fillStyle = `rgba(20,28,18,${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(best) {
    dimOverlay(0.45);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 290, 130, 700, 440, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 58px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Verdant Vale', 640, 210);
    ctx.font = `400 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('A quiet gardening year: 28 days, 4 seasons, 5 crops.', 640, 252);
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const lines = [
      'Click a bed to plant the seed in hand, or water it with the can.',
      'Ripe crops are picked with a click. Sell the basket, buy more seeds.',
      'Dry beds do not grow — watch the blue moisture bar under each bed.',
      'Crops pay x1.5 in their favoured season. The year ends after day 28.',
      '',
      'Keys: 1-5 pick a seed · W watering can · Enter ends the day · H help',
    ];
    for (let index = 0; index < lines.length; index += 1) {
      ctx.fillText(lines[index], 640, 300 + index * 28);
    }
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.button;
    ctx.fillText('Click or press Enter to start', 640, 500);
    if (best > 0) {
      ctx.font = `400 15px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best score: ${best}`, 640, 534);
    }
  }

  function drawOver(state, best) {
    dimOverlay(0.5);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 340, 150, 600, 400, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('The year is over', 640, 220);
    ctx.font = `400 18px ${FONT}`;
    const value = basketValue(state);
    const lines = [
      `Final score: ${state.coins + value}`,
      `Purse: ${state.coins} coins · Basket: ${value} coins`,
      `Crops harvested: ${state.harvestedCount} · Coins earned selling: ${state.earned}`,
      '',
      best > 0 ? `Best score: ${best}` : 'Your first year in the Vale is done.',
    ];
    for (let index = 0; index < lines.length; index += 1) {
      ctx.fillText(lines[index], 640, 280 + index * 32);
    }
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.button;
    ctx.fillText('Press Enter to plant a new year', 640, 500);
  }

  function drawPaused() {
    dimOverlay(0.45);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 490, 290, 300, 120, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Paused', 640, 335);
    ctx.font = `400 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Enter to keep gardening', 640, 368);
  }

  function drawHelp() {
    dimOverlay(0.35);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 390, 170, 500, 340, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('How to garden', 640, 214);
    ctx.font = `400 16px ${FONT}`;
    ctx.textAlign = 'left';
    const lines = [
      'Click a bed — plant the seed in hand, or water it with the can.',
      'Click a ripe crop to pick it into the basket.',
      'Click a seed in the shop to buy it (and hold it).',
      'Click Sell to turn the basket into coins.',
      'End Day grows watered crops and dries the soil. Rain helps.',
      'Each crop pays x1.5 in its favoured season — check the shop header.',
      '',
      'Keys: 1-5 seeds · W water · Enter end day · P pause · M mute · H close',
    ];
    for (let index = 0; index < lines.length; index += 1) {
      ctx.fillText(lines[index], 420, 252 + index * 28);
    }
  }

  /** Paint one frame. `hover` is the pointer in logical coordinates, or null. */
  function draw(state, screen, best, hover, helpOpen) {
    resize();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);
    drawSky(state);
    drawBeds(state, hover);
    drawPanel(state);
    drawTopBar(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) drawTitle(best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    if (helpOpen && screen === SCREEN_PLAY) drawHelp();
    if (screen === SCREEN_PLAY && !helpOpen) drawCursor(state, hover);
    ctx.restore();
  }

  return { draw, hitTest, toLogical };
}
