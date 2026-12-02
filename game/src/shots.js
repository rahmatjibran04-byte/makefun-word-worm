// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by an autopilot that pathfinds to the next
// letter with a cheapest-path search, so the frame is what a real game looks like
// and the same seed always gives the same frame.

import { GRID, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 600;

/** Cheapest path from the worm's head to a cell, avoiding walls and the worm's
 * own body (the tail cell counts as free: it moves away). Stepping onto a tile
 * that is not the target costs far more than a free cell, so the autopilot goes
 * around decoys and out-of-order letters when it can, and only crosses one when
 * there is no other way through. Returns the list of cells, head first, or null
 * when no path exists. */
function findPath(state, target) {
  const head = state.worm.head();
  const key = (col, row) => `${col},${row}`;
  const targetKey = key(target.col, target.row);
  const cost = new Map([[key(head.col, head.row), 0]]);
  const cameFrom = new Map();
  const open = [{ col: head.col, row: head.row }];
  const wrongTileAt = (col, row) => state.tiles.some(
    (tile) => tile.col === col && tile.row === row && !(tile.col === target.col && tile.row === target.row),
  );
  while (open.length > 0) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i += 1) {
      if ((cost.get(key(open[i].col, open[i].row)) ?? Infinity) < (cost.get(key(open[bestIndex].col, open[bestIndex].row)) ?? Infinity)) bestIndex = i;
    }
    const at = open.splice(bestIndex, 1)[0];
    const atKey = key(at.col, at.row);
    if (atKey === targetKey) {
      const path = [at];
      let cursor = atKey;
      while (cameFrom.has(cursor)) {
        const previous = cameFrom.get(cursor);
        path.unshift(previous);
        cursor = key(previous.col, previous.row);
      }
      return path;
    }
    for (const step of [{ dc: 1, dr: 0 }, { dc: -1, dr: 0 }, { dc: 0, dr: 1 }, { dc: 0, dr: -1 }]) {
      const col = at.col + step.dc;
      const row = at.row + step.dr;
      if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) continue;
      const nextKey = key(col, row);
      if (state.worm.occupies(col, row, true)) continue;
      const stepCost = wrongTileAt(col, row) ? 50 : 1;
      const nextCost = (cost.get(atKey) ?? Infinity) + stepCost;
      if (nextCost < (cost.get(nextKey) ?? Infinity)) {
        cost.set(nextKey, nextCost);
        cameFrom.set(nextKey, at);
        if (!open.some((cell) => cell.col === col && cell.row === row)) open.push({ col, row });
      }
    }
  }
  return null;
}

/** The autopilot's steering: toward the next letter of the spelling, or, when no
 * path reaches it, toward any safe neighbour instead of into a wall. */
function autopilot(state, nextLetter) {
  const tile = state.tiles.find((candidate) => candidate.isTarget && candidate.letter === nextLetter);
  if (tile) {
    const path = findPath(state, tile);
    if (path !== null && path.length >= 2) {
      const head = state.worm.head();
      return { dc: path[1].col - head.col, dr: path[1].row - head.row };
    }
  }
  const head = state.worm.head();
  const current = state.worm.direction;
  const options = [current, { dc: 0, dr: -1 }, { dc: 0, dr: 1 }, { dc: -1, dr: 0 }, { dc: 1, dr: 0 }];
  for (const option of options) {
    const col = head.col + option.dc;
    const row = head.row + option.dr;
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) continue;
    if (state.worm.occupies(col, row, true)) continue;
    return option;
  }
  return current;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.stepDemo(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.startGame();
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_LIMIT_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const direction = autopilot(world.state, world.nextLetter());
    const events = world.step(STEP, direction);
    if (world.state.over) break;
    if (name === 'play' && world.state.level >= 2 && world.state.filled >= 2) break;
    if (events === 0 && index > 0 && world.state.timeLeft <= 0) break;
  }
  const over = world.state.over;
  if (name === 'end') {
    // A still taken a moment after the finish: the score popups have faded and
    // only the end panel and the finished board are left to read.
    world.state.popups = [];
    world.state.particles = [];
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
