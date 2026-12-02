// Word Worm: every tuning number, size and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. The grid sits left, a side panel with the next letter,
// streak and on-screen arrows sits right.

export const FIELD = { width: 1280, height: 720 };

export const GRID = { cols: 12, rows: 9, cell: 60, x: 64, y: 144 };

export const SIDE = { x: 816, y: 144, width: 440, height: 540 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LIVES = 3;
export const WORDS_PER_GAME = 5;
export const WORD_TIME = 45;

/** Seconds per worm step at each level: the worm gets faster as the words get longer. */
export const LEVEL_SPEED = [0.24, 0.21, 0.18, 0.15, 0.13];
/** Decoy letter tiles on the grid at each level. */
export const LEVEL_DECOYS = [4, 6, 8, 10, 12];
/** Target word length at each level. */
export const LEVEL_LENGTHS = [4, 5, 6, 7, 8];

/** Points for one correct letter: 100 times the streak after this letter. */
export const LETTER_POINTS = 100;
/** Flat bonus for finishing a word, plus this per second left on the clock. */
export const WORD_BONUS = 200;
export const TIME_BONUS_PER_SECOND = 10;

export const PALETTE = {
  backdrop: '#0e1a12',
  garden: '#16281b',
  gardenAlt: '#1a2f20',
  gridLine: '#243d2c',
  panel: '#1d3324',
  panelEdge: '#33503c',
  text: '#f2f7ee',
  muted: '#a8bfa9',
  worm: '#58d158',
  wormBelly: '#8be28b',
  wormHead: '#3aa83a',
  targetTile: '#ffd60a',
  targetText: '#231f00',
  decoyTile: '#3d5a44',
  decoyText: '#d8e6d3',
  slotEmpty: '#2c4a34',
  slotNext: '#ffd60a',
  slotFilled: '#37c978',
  danger: '#e5534b',
  timer: '#ffd60a',
  timerLow: '#e5534b',
  dpad: '#2c4a34',
  dpadArrow: '#eaf5e6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-worm.best';

/** Pixel centre of a grid cell, for particles, popups and tile drawing. */
export function cellCenter(col, row) {
  return {
    x: GRID.x + col * GRID.cell + GRID.cell / 2,
    y: GRID.y + row * GRID.cell + GRID.cell / 2,
  };
}

/** The four on-screen arrow buttons, in field coordinates. Input and render share
 * this one definition so a tap and a drawing can never disagree. */
export function dpadButtons() {
  const cx = SIDE.x + SIDE.width / 2;
  const cy = SIDE.y + 430;
  const size = 72;
  const gap = 8;
  return {
    up: { x: cx - size / 2, y: cy - size - gap, w: size, h: size },
    down: { x: cx - size / 2, y: cy + gap, w: size, h: size },
    left: { x: cx - size - gap, y: cy - size / 2, w: size, h: size },
    right: { x: cx + gap, y: cy - size / 2, w: size, h: size },
  };
}
