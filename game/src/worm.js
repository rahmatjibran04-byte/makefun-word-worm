// The worm itself: a chain of grid cells, head first. It knows nothing about words
// or scoring — it only moves, grows and shrinks — so the world can drive it and the
// screenshots' autopilot can steer it with the same calls.

import { GRID } from './config.js';

const START_LENGTH = 3;
const MIN_LENGTH = 2;

export function createWorm() {
  const segments = [];
  let direction = { dc: 1, dr: 0 };
  let queued = null;
  let growth = 0;

  function reset() {
    segments.length = 0;
    const row = Math.floor(GRID.rows / 2);
    const col = Math.floor(GRID.cols / 2);
    for (let i = 0; i < START_LENGTH; i += 1) segments.push({ col: col - i, row });
    direction = { dc: 1, dr: 0 };
    queued = null;
    growth = 0;
  }

  /** Queue a turn. A reversal (straight back into the neck) is ignored. */
  function queueDirection(dc, dr) {
    const current = queued ?? direction;
    if (dc === -current.dc && dr === -current.dr) return;
    if (dc === current.dc && dr === current.dr) return;
    queued = { dc, dr };
  }

  /** The cell the head would enter on the next step. */
  function nextHead() {
    const dir = queued ?? direction;
    const head = segments[0];
    return { col: head.col + dir.dc, row: head.row + dir.dr };
  }

  /** Move one cell. Returns the new head cell. */
  function step() {
    if (queued !== null) {
      direction = queued;
      queued = null;
    }
    const head = nextHead();
    segments.unshift(head);
    if (growth > 0) growth -= 1;
    else segments.pop();
    return head;
  }

  /** Grow by one segment on the next step (eating a correct letter). */
  function grow() {
    growth += 1;
  }

  /** Shrink by one segment (eating a wrong letter), never below the minimum. */
  function shrink() {
    if (segments.length > MIN_LENGTH) segments.pop();
  }

  /** True when any segment sits on this cell. The tail cell counts as free when it
   * is about to move away, which the caller says with `tailMoves`. */
  function occupies(col, row, tailMoves) {
    const limit = tailMoves ? segments.length - 1 : segments.length;
    for (let i = 0; i < limit; i += 1) {
      if (segments[i].col === col && segments[i].row === row) return true;
    }
    return false;
  }

  reset();
  return {
    segments,
    get direction() {
      return direction;
    },
    get length() {
      return segments.length;
    },
    head() {
      return segments[0];
    },
    reset,
    queueDirection,
    nextHead,
    step,
    grow,
    shrink,
    occupies,
  };
}
