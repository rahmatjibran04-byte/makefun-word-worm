// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is drawn from code — canvas shapes and text,
// no images — so the game loads nothing over the network.

import { FIELD, FONT, GRID, LIVES, PALETTE, SIDE, WORD_TIME, WORDS_PER_GAME, cellCenter, dpadButtons } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SLOT = { size: 52, gap: 8, y: 66 };
const TIMER = { y: 128, height: 10 };

function roundRect(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function plain(value, x, y, size, color, align, baseline) {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawGarden() {
    context.fillStyle = PALETTE.garden;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = '#1e3a26';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % FIELD.width;
      const y = (i * 97) % FIELD.height;
      context.beginPath();
      context.arc(x, y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGrid() {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        context.fillStyle = (col + row) % 2 === 0 ? PALETTE.garden : PALETTE.gardenAlt;
        context.fillRect(GRID.x + col * GRID.cell, GRID.y + row * GRID.cell, GRID.cell, GRID.cell);
      }
    }
    context.strokeStyle = PALETTE.gridLine;
    context.lineWidth = 2;
    context.strokeRect(GRID.x, GRID.y, GRID.cols * GRID.cell, GRID.rows * GRID.cell);
  }

  function drawTiles(state) {
    const next = state.word[state.filled] ?? '';
    for (const tile of state.tiles) {
      const at = cellCenter(tile.col, tile.row);
      const isNext = tile.isTarget && tile.letter === next;
      context.beginPath();
      context.arc(at.x, at.y, 24, 0, Math.PI * 2);
      if (isNext) {
        context.shadowColor = PALETTE.targetTile;
        context.shadowBlur = 18;
        context.fillStyle = PALETTE.targetTile;
      } else if (tile.isTarget) {
        context.shadowBlur = 0;
        context.fillStyle = '#c9a800';
      } else {
        context.shadowBlur = 0;
        context.fillStyle = PALETTE.decoyTile;
      }
      context.fill();
      context.shadowBlur = 0;
      context.strokeStyle = isNext ? '#fff3b0' : 'rgba(0,0,0,0.25)';
      context.lineWidth = isNext ? 3 : 1;
      context.stroke();
      text(tile.letter, at.x, at.y + 11, 30, tile.isTarget ? PALETTE.targetText : PALETTE.decoyText, 'center');
    }
  }

  function drawWorm(state) {
    const segments = state.worm.segments;
    for (let i = segments.length - 1; i >= 1; i -= 1) {
      const at = cellCenter(segments[i].col, segments[i].row);
      const radius = 22 - Math.min(6, i);
      context.beginPath();
      context.arc(at.x, at.y, radius, 0, Math.PI * 2);
      context.fillStyle = i % 2 === 0 ? PALETTE.worm : PALETTE.wormBelly;
      context.fill();
    }
    const head = cellCenter(segments[0].col, segments[0].row);
    const dir = state.worm.direction;
    context.beginPath();
    context.arc(head.x, head.y, 25, 0, Math.PI * 2);
    context.fillStyle = PALETTE.wormHead;
    context.fill();
    const eyeOff = 9;
    const eyeForward = 8;
    const perp = { x: -dir.dr, y: dir.dc };
    for (const side of [-1, 1]) {
      const ex = head.x + dir.dc * eyeForward + perp.x * eyeOff * side;
      const ey = head.y + dir.dr * eyeForward + perp.y * eyeOff * side;
      context.beginPath();
      context.arc(ex, ey, 6, 0, Math.PI * 2);
      context.fillStyle = '#ffffff';
      context.fill();
      context.beginPath();
      context.arc(ex + dir.dc * 2, ey + dir.dr * 2, 3, 0, Math.PI * 2);
      context.fillStyle = '#10240f';
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      context.globalAlpha = Math.max(0, particle.ttl / particle.max);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (const popup of state.popups) {
      context.globalAlpha = Math.max(0, Math.min(1, popup.ttl / popup.max));
      text(popup.text, popup.x, popup.y, popup.size, popup.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, best) {
    text('WORD WORM', 24, 44, 30, PALETTE.worm, 'left');
    text(`SCORE ${state.score}`, 330, 44, 28, PALETTE.text, 'left');
    text(`WORD ${state.level} / ${WORDS_PER_GAME}`, 640, 44, 28, PALETTE.text, 'center');
    let hearts = '';
    for (let i = 0; i < LIVES; i += 1) hearts += i < state.lives ? '♥' : '♡';
    text(hearts, 900, 44, 28, PALETTE.danger, 'left');
    text(`STREAK x${state.streak}`, 1256, 44, 28, state.streak >= 2 ? PALETTE.targetTile : PALETTE.muted, 'right');
  }

  function drawSlots(state) {
    const word = state.word;
    const total = word.length * (SLOT.size + SLOT.gap) - SLOT.gap;
    const startX = GRID.x + (GRID.cols * GRID.cell - total) / 2;
    for (let i = 0; i < word.length; i += 1) {
      const x = startX + i * (SLOT.size + SLOT.gap);
      const filled = i < state.filled;
      const isNext = i === state.filled;
      roundRect(context, x, SLOT.y, SLOT.size, SLOT.size, 10);
      context.fillStyle = filled ? PALETTE.slotFilled : PALETTE.slotEmpty;
      context.fill();
      context.lineWidth = isNext ? 4 : 2;
      context.strokeStyle = isNext ? PALETTE.slotNext : PALETTE.gridLine;
      context.stroke();
      if (filled) text(word[i], x + SLOT.size / 2, SLOT.y + 38, 32, '#ffffff', 'center');
      else if (isNext) text('?', x + SLOT.size / 2, SLOT.y + 38, 30, PALETTE.slotNext, 'center');
    }
  }

  function drawTimer(state) {
    const fraction = Math.max(0, state.timeLeft / WORD_TIME);
    context.fillStyle = '#0a140d';
    context.fillRect(GRID.x, TIMER.y, GRID.cols * GRID.cell, TIMER.height);
    context.fillStyle = fraction < 0.22 ? PALETTE.timerLow : PALETTE.timer;
    context.fillRect(GRID.x, TIMER.y, GRID.cols * GRID.cell * fraction, TIMER.height);
    text(`${Math.ceil(state.timeLeft)}s`, GRID.x + GRID.cols * GRID.cell + 12, TIMER.y + 10, 18, PALETTE.muted, 'left');
  }

  function drawSidePanel(state, best) {
    roundRect(context, SIDE.x, SIDE.y, SIDE.width, SIDE.height, 16);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    const next = state.word[state.filled] ?? '–';
    plain('NEXT LETTER', SIDE.x + 28, SIDE.y + 40, 20, PALETTE.muted, 'left');
    context.beginPath();
    context.arc(SIDE.x + 70, SIDE.y + 100, 42, 0, Math.PI * 2);
    context.fillStyle = PALETTE.targetTile;
    context.shadowColor = PALETTE.targetTile;
    context.shadowBlur = 16;
    context.fill();
    context.shadowBlur = 0;
    text(next, SIDE.x + 70, SIDE.y + 116, 52, PALETTE.targetText, 'center');
    plain('Eat this letter next.', SIDE.x + 130, SIDE.y + 92, 20, PALETTE.text, 'left');
    plain('Any other letter costs a life.', SIDE.x + 130, SIDE.y + 120, 20, PALETTE.muted, 'left');
    plain(`WORDS DONE  ${state.wordsDone} / ${WORDS_PER_GAME}`, SIDE.x + 28, SIDE.y + 190, 22, PALETTE.text, 'left');
    plain(`BEST STREAK  x${state.bestStreak}`, SIDE.x + 28, SIDE.y + 222, 22, PALETTE.text, 'left');
    plain(`BEST SCORE  ${best}`, SIDE.x + 28, SIDE.y + 254, 22, PALETTE.text, 'left');
    plain('Arrows / WASD — steer the worm', SIDE.x + 28, SIDE.y + 296, 20, PALETTE.muted, 'left');
    plain('Tap the arrows — steer by mouse', SIDE.x + 28, SIDE.y + 322, 20, PALETTE.muted, 'left');
    plain('P — pause', SIDE.x + 28, SIDE.y + 348, 20, PALETTE.muted, 'left');
    const buttons = dpadButtons();
    for (const [name, button] of Object.entries(buttons)) {
      roundRect(context, button.x, button.y, button.w, button.h, 12);
      context.fillStyle = PALETTE.dpad;
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = PALETTE.panelEdge;
      context.stroke();
      const cx = button.x + button.w / 2;
      const cy = button.y + button.h / 2;
      context.fillStyle = PALETTE.dpadArrow;
      context.beginPath();
      if (name === 'up') {
        context.moveTo(cx, cy - 18);
        context.lineTo(cx - 16, cy + 12);
        context.lineTo(cx + 16, cy + 12);
      } else if (name === 'down') {
        context.moveTo(cx, cy + 18);
        context.lineTo(cx - 16, cy - 12);
        context.lineTo(cx + 16, cy - 12);
      } else if (name === 'left') {
        context.moveTo(cx - 18, cy);
        context.lineTo(cx + 12, cy - 16);
        context.lineTo(cx + 12, cy + 16);
      } else {
        context.moveTo(cx + 18, cy);
        context.lineTo(cx - 12, cy - 16);
        context.lineTo(cx - 12, cy + 16);
      }
      context.closePath();
      context.fill();
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 780;
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 80;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    roundRect(context, x, y, width, height, 20);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (typeof line === 'string') plain(line, FIELD.width / 2, y + 130 + i * lineHeight, 22, PALETTE.muted, 'center');
      else plain(line.text, FIELD.width / 2, y + 130 + i * lineHeight, 22, line.color, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.targetTile, 'center');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(performance.now() / 30) * state.shake * 8 : 0;
    const shakeY = state.shake > 0 ? Math.cos(performance.now() / 36) * state.shake * 8 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawGarden();
    drawGrid();
    drawTiles(state);
    drawWorm(state);
    drawParticles(state);
    drawPopups(state);
    if (screen === SCREEN_TITLE) {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      context.fillStyle = 'rgba(10, 20, 13, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('WORD WORM', [
        'Spell the word before the worm runs out of room.',
        '',
        { text: 'THE TWIST: eat letters IN SPELLING ORDER.', color: PALETTE.targetTile },
        { text: 'A later letter eaten too early costs a life.', color: PALETTE.targetTile },
        'Steer with Arrow keys / WASD, or tap the on-screen arrows.',
        'Correct letter: +100 x streak, and the worm grows.',
        'Wrong letter or wall: lose 1 of 3 lives.',
        '45 seconds per word, 5 words a game.',
        '',
        `Best score so far: ${best}`,
      ], 'Press Space or click to play');
      return;
    }
    drawHud(state, best);
    drawSlots(state);
    drawTimer(state);
    drawSidePanel(state, best);
    if (screen === SCREEN_PLAY && state.ready > 0) {
      context.fillStyle = 'rgba(10, 20, 13, 0.45)';
      context.fillRect(GRID.x, GRID.y, GRID.cols * GRID.cell, GRID.rows * GRID.cell);
      text('GET READY…', GRID.x + (GRID.cols * GRID.cell) / 2, GRID.y + (GRID.rows * GRID.cell) / 2, 44, PALETTE.targetTile, 'center');
    }
    if (screen === SCREEN_PAUSED) {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      context.fillStyle = 'rgba(10, 20, 13, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('Paused', ['The worm waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      context.fillStyle = 'rgba(10, 20, 13, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      const won = state.won;
      drawPanel(won ? 'YOU DID IT!' : 'OUT OF LIVES', [
        `Final score: ${state.score}`,
        `Words completed: ${state.wordsDone} / ${WORDS_PER_GAME}`,
        `Best streak: x${state.bestStreak}`,
        `Best score: ${Math.max(best, state.score)}`,
        won ? 'You spelled all five words!' : `The word was ${state.word}.`,
      ], 'Press Space or click to play again');
    }
    if (state.flash > 0) {
      context.fillStyle = `rgba(229, 83, 75, ${state.flash * 0.3})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
