// Keyboard and pointer input. Held keys steer the worm; one-shot presses (start,
// restart, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Tapping an on-screen
// arrow steers; tapping anywhere else confirms.

import { FIELD, dpadButtons } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let direction = { dc: 1, dr: 0 };
  let actions = 0;

  function setDirection(dc, dr) {
    direction = { dc, dr };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) setDirection(0, -1);
    else if (DOWN.has(event.code)) setDirection(0, 1);
    else if (LEFT.has(event.code)) setDirection(-1, 0);
    else if (RIGHT.has(event.code)) setDirection(1, 0);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {});

  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    const x = (event.clientX - rect.left - offsetX) / scale;
    const y = (event.clientY - rect.top - offsetY) / scale;
    const buttons = dpadButtons();
    const hit = (button) => x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
    if (hit(buttons.up)) setDirection(0, -1);
    else if (hit(buttons.down)) setDirection(0, 1);
    else if (hit(buttons.left)) setDirection(-1, 0);
    else if (hit(buttons.right)) setDirection(1, 0);
    else actions |= ACTION_CONFIRM;
  });

  return {
    /** The player's current steering, as {dc, dr}. */
    direction() {
      return direction;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
