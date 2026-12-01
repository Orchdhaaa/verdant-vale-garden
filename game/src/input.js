// Verdant Vale — mouse and keyboard, nothing else. Clicks and key presses are
// queued and taken once a frame, so a fast click is never lost between frames.

/** One-frame actions, as a bitmask the loop reads. */
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HELP = 4;

/**
 * Listen on `canvas` for clicks and keys. `toLogical(clientX, clientY)` turns a
 * pointer position into the garden's 1280x720 logical coordinates (the renderer
 * owns that mapping, since it owns the letterbox).
 */
export function createInput(canvas, toLogical) {
  const clicks = [];
  const keys = [];
  let hover = null;

  function logicalFromEvent(event) {
    const point = toLogical(event.clientX, event.clientY);
    return point;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const point = logicalFromEvent(event);
    if (point) clicks.push(point);
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = logicalFromEvent(event);
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.push(event.key);
  });

  /** The clicks queued since the last frame, oldest first. */
  function takeClicks() {
    return clicks.splice(0, clicks.length);
  }

  /** The keys pressed since the last frame, oldest first. */
  function takeKeys() {
    return keys.splice(0, keys.length);
  }

  /** Where the pointer rests in logical coordinates, or null. */
  function pointer() {
    return hover;
  }

  /** Confirm / pause / help pressed since the last frame, as a bitmask. */
  function takeActions() {
    let actions = 0;
    for (const key of takeKeys()) {
      if (key === 'Enter' || key === ' ') actions |= ACTION_CONFIRM;
      else if (key === 'p' || key === 'P' || key === 'Escape') actions |= ACTION_PAUSE;
      else if (key === 'h' || key === 'H') actions |= ACTION_HELP;
      else keys.push(key);
    }
    return actions;
  }

  return { takeClicks, takeKeys, takeActions, pointer };
}
