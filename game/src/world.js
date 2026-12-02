// Word Worm's rules and state, with no drawing and no browser in it: the worm, the
// letter tiles, the clock, the score, the lives and the streak. step() advances one
// fixed step and returns what happened as bit flags, so the caller can play sounds
// and announce without the world knowing about screens. The twist lives here: only
// the NEXT letter of the spelling counts. Eating any other letter — a decoy, or a
// later letter of the same word too early — costs a life.

import {
  GRID,
  LETTER_POINTS,
  LEVEL_DECOYS,
  LEVEL_LENGTHS,
  LEVEL_SPEED,
  LIVES,
  STEP,
  TIME_BONUS_PER_SECOND,
  WORD_BONUS,
  WORD_TIME,
  WORDS_PER_GAME,
  cellCenter,
} from './config.js';
import { createWorm } from './worm.js';
import { pickWords } from './words.js';

export const EVENT_CORRECT = 1;
export const EVENT_WRONG = 2;
export const EVENT_WORD = 4;
export const EVENT_TIMEOUT = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function burst(particles, x, y, color) {
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const speed = 90 + (i % 3) * 50;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ttl: 0.6, max: 0.6, color, size: 4 + (i % 3) * 2,
    });
  }
}

export function createWorld(random) {
  const worm = createWorm();
  const state = {
    worm,
    tiles: [],
    words: [],
    wordIndex: 0,
    word: '',
    filled: 0,
    score: 0,
    lives: LIVES,
    level: 1,
    wordsDone: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: WORD_TIME,
    moveTimer: 0,
    ready: 0,
    flash: 0,
    shake: 0,
    particles: [],
    popups: [],
    over: false,
    won: false,
    reason: '',
  };

  function randomEmptyCell(avoidHead) {
    const head = worm.head();
    for (let tries = 0; tries < 200; tries += 1) {
      const col = Math.floor(random() * GRID.cols);
      const row = Math.floor(random() * GRID.rows);
      if (worm.occupies(col, row, false)) continue;
      if (state.tiles.some((tile) => tile.col === col && tile.row === row)) continue;
      if (avoidHead && Math.abs(col - head.col) + Math.abs(row - head.row) <= 1) continue;
      return { col, row };
    }
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (worm.occupies(col, row, false)) continue;
        if (state.tiles.some((tile) => tile.col === col && tile.row === row)) continue;
        if (avoidHead && Math.abs(col - head.col) + Math.abs(row - head.row) <= 1) continue;
        return { col, row };
      }
    }
    return null;
  }

  function placeTile(letter, isTarget, avoidHead) {
    const cell = randomEmptyCell(avoidHead);
    if (cell === null) return;
    state.tiles.push({ col: cell.col, row: cell.row, letter, isTarget });
  }

  function randomDecoyLetter() {
    const next = nextLetter();
    let letter = LETTERS[Math.floor(random() * LETTERS.length)];
    while (letter === next) letter = LETTERS[Math.floor(random() * LETTERS.length)];
    return letter;
  }

  function nextLetter() {
    return state.word[state.filled] ?? '';
  }

  function setupWord(index) {
    state.wordIndex = index;
    state.level = index + 1;
    state.word = state.words[index];
    state.filled = 0;
    state.timeLeft = WORD_TIME;
    state.moveTimer = 0;
    state.ready = 0.8;
    state.tiles = [];
    worm.reset();
    for (const letter of state.word) placeTile(letter, true, false);
    const decoys = LEVEL_DECOYS[index] ?? 4;
    for (let i = 0; i < decoys; i += 1) placeTile(randomDecoyLetter(), false, true);
    // Fair start: the worm must be able to reach the next letter without eating
    // a wrong one. Random tiles can box the spawn in on every side; when no
    // clean route exists, scatter the tiles again until there is one.
    for (let attempt = 0; attempt < 30 && !hasCleanPath(); attempt += 1) {
      const kept = state.tiles.map((tile) => ({ letter: tile.letter, isTarget: tile.isTarget }));
      state.tiles = [];
      for (const tile of kept) placeTile(tile.letter, tile.isTarget, tile.isTarget && tile.letter === nextLetter() ? false : true);
    }
  }

  /** True when the worm can reach the next letter of the spelling without
   * crossing a wrong tile or its own body. */
  function hasCleanPath() {
    const target = state.tiles.find((tile) => tile.isTarget && tile.letter === nextLetter());
    if (!target) return false;
    const head = worm.head();
    const key = (col, row) => `${col},${row}`;
    const seen = new Set([key(head.col, head.row)]);
    const queue = [head];
    while (queue.length > 0) {
      const at = queue.shift();
      if (at.col === target.col && at.row === target.row) return true;
      for (const step of [{ dc: 1, dr: 0 }, { dc: -1, dr: 0 }, { dc: 0, dr: 1 }, { dc: 0, dr: -1 }]) {
        const col = at.col + step.dc;
        const row = at.row + step.dr;
        if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) continue;
        if (seen.has(key(col, row))) continue;
        if (worm.occupies(col, row, true)) continue;
        if (state.tiles.some((tile) => tile.col === col && tile.row === row && !(tile.col === target.col && tile.row === target.row))) continue;
        seen.add(key(col, row));
        queue.push({ col, row });
      }
    }
    return false;
  }

  function reset() {
    state.words = pickWords(LEVEL_LENGTHS, random);
    state.score = 0;
    state.lives = LIVES;
    state.wordsDone = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.particles = [];
    state.popups = [];
    state.flash = 0;
    state.shake = 0;
    state.over = false;
    state.won = false;
    state.reason = '';
    setupWord(0);
  }

  function startGame() {
    reset();
    // A beat to read the word and the next letter before the worm sets off.
    state.ready = 1.4;
  }

  /** Lose one life. Returns EVENT_OVER as well when that was the last life. */
  function loseLife() {
    state.lives -= 1;
    state.streak = 0;
    state.flash = 1;
    state.shake = 0.6;
    state.ready = 0.9;
    worm.reset();
    if (state.lives <= 0) {
      state.over = true;
      state.reason = 'lives';
      return EVENT_OVER;
    }
    return 0;
  }

  /** Move on to the next word, or end the game when the words run out. */
  function advanceWord() {
    if (state.wordIndex + 1 >= WORDS_PER_GAME) {
      state.over = true;
      state.reason = 'done';
      return EVENT_OVER;
    }
    setupWord(state.wordIndex + 1);
    return 0;
  }

  function eatTile(tile) {
    const at = cellCenter(tile.col, tile.row);
    state.tiles = state.tiles.filter((other) => other !== tile);
    if (tile.isTarget && tile.letter === nextLetter()) {
      state.filled += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      const points = LETTER_POINTS * state.streak;
      state.score += points;
      state.popups.push({ x: at.x, y: at.y - 20, text: `+${points}`, ttl: 1, max: 1, color: '#ffd60a', size: 30 });
      burst(state.particles, at.x, at.y, '#ffd60a');
      worm.grow();
      if (state.filled >= state.word.length) {
        const bonus = WORD_BONUS + Math.round(state.timeLeft) * TIME_BONUS_PER_SECOND;
        state.score += bonus;
        state.wordsDone += 1;
        state.popups.push({ x: at.x, y: at.y - 56, text: `WORD BONUS +${bonus}`, ttl: 1.4, max: 1.4, color: '#37c978', size: 26 });
        if (state.wordsDone >= WORDS_PER_GAME) {
          state.over = true;
          state.won = true;
          state.reason = 'done';
          return EVENT_CORRECT | EVENT_WORD | EVENT_WIN | EVENT_OVER;
        }
        const advanced = advanceWord();
        return EVENT_CORRECT | EVENT_WORD | advanced;
      }
      return EVENT_CORRECT;
    }
    // Wrong letter: a decoy, or a real letter eaten out of order. The tile is gone,
    // so a needed letter eaten too early comes back somewhere else to stay fair.
    // A respawned tile never lands right next to the worm's head, where it could
    // be eaten by accident on the very next move.
    if (tile.isTarget) placeTile(tile.letter, true, true);
    else placeTile(randomDecoyLetter(), false, true);
    state.popups.push({ x: at.x, y: at.y - 20, text: 'WRONG ORDER!', ttl: 1, max: 1, color: '#e5534b', size: 26 });
    return EVENT_WRONG | loseLife();
  }

  function doMove(direction) {
    if (direction) worm.queueDirection(direction.dc, direction.dr);
    const next = worm.nextHead();
    if (next.col < 0 || next.col >= GRID.cols || next.row < 0 || next.row >= GRID.rows
      || worm.occupies(next.col, next.row, true)) {
      state.popups.push({ x: cellCenter(6, 4).x, y: cellCenter(6, 4).y, text: 'OUCH! WALL!', ttl: 1, max: 1, color: '#e5534b', size: 26 });
      return EVENT_WRONG | loseLife();
    }
    const head = worm.step();
    const tile = state.tiles.find((candidate) => candidate.col === head.col && candidate.row === head.row);
    if (tile) return eatTile(tile);
    return 0;
  }

  /**
   * One fixed step. `direction` is the player's current steering {dc, dr} or null.
   * The worm moves on its own clock (faster at higher levels); the word clock runs
   * in real time. Returns the EVENT_* flags for everything that happened.
   */
  function step(dt, direction) {
    if (state.over) return 0;
    let events = 0;
    // A short breather after starting, after each new word and after losing a
    // life: the worm holds still and the clock waits, so the player can read
    // the board before steering again.
    if (state.ready > 0) {
      state.ready -= dt;
      state.flash = Math.max(0, state.flash - dt * 2);
      state.shake = Math.max(0, state.shake - dt);
      return 0;
    }
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.popups.push({ x: cellCenter(6, 4).x, y: cellCenter(6, 4).y, text: "TIME'S UP!", ttl: 1, max: 1, color: '#e5534b', size: 26 });
      events |= EVENT_TIMEOUT | loseLife();
      if (!state.over) events |= advanceWord();
      state.timeLeft = state.over ? 0 : WORD_TIME;
    }
    if (!state.over) {
      state.moveTimer += dt;
      const interval = LEVEL_SPEED[state.level - 1] ?? 0.2;
      while (state.moveTimer >= interval && !state.over) {
        state.moveTimer -= interval;
        events |= doMove(direction);
      }
    }
    state.flash = Math.max(0, state.flash - dt * 2);
    state.shake = Math.max(0, state.shake - dt);
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.ttl -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.ttl > 0);
    for (const popup of state.popups) {
      popup.y -= 24 * dt;
      popup.ttl -= dt;
    }
    state.popups = state.popups.filter((popup) => popup.ttl > 0);
    return events;
  }

  /** The title screen's backdrop: the worm wanders on its own, eating nothing. */
  function stepDemo(dt) {
    state.moveTimer += dt;
    const interval = LEVEL_SPEED[0];
    while (state.moveTimer >= interval) {
      state.moveTimer -= interval;
      const head = worm.head();
      const dir = worm.direction;
      const options = [dir, { dc: 0, dr: -1 }, { dc: 0, dr: 1 }, { dc: -1, dr: 0 }, { dc: 1, dr: 0 }];
      for (const option of options) {
        const col = head.col + option.dc;
        const row = head.row + option.dr;
        if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) continue;
        if (worm.occupies(col, row, true)) continue;
        worm.queueDirection(option.dc, option.dr);
        break;
      }
      worm.step();
    }
    for (const particle of state.particles) particle.ttl -= dt;
    state.particles = state.particles.filter((particle) => particle.ttl > 0);
  }

  reset();
  return { state, reset, startGame, step, stepDemo, nextLetter };
}
