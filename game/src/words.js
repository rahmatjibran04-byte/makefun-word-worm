// The word list: plain everyday English words, grouped by length. Level 1 plays a
// 4-letter word, level 5 an 8-letter one, so the spelling challenge grows with the
// worm's speed. Every word is common enough that any player can spell it.

const WORDS_BY_LENGTH = {
  4: ['BEAR', 'LION', 'FROG', 'WOLF', 'FISH', 'CAKE', 'MILK', 'STAR', 'MOON', 'RAIN', 'WIND', 'FIRE'],
  5: ['APPLE', 'BREAD', 'CHAIR', 'DANCE', 'EAGLE', 'FLAME', 'GRAPE', 'HEART', 'JUICE', 'LEMON', 'MANGO', 'MUSIC', 'OCEAN', 'PIANO'],
  6: ['BANANA', 'CAMERA', 'GARDEN', 'GUITAR', 'HAMMER', 'ISLAND', 'JUNGLE', 'KITTEN', 'MARKET', 'NATURE', 'ORANGE', 'PLANET', 'ROCKET', 'SUNSET'],
  7: ['DOLPHIN', 'LANTERN', 'POPCORN', 'RAINBOW', 'MYSTERY', 'JOURNEY', 'CAPTAIN', 'DIAMOND', 'FREEDOM', 'HOLIDAY', 'LIBRARY', 'PENGUIN'],
  8: ['ELEPHANT', 'COMPUTER', 'MOUNTAIN', 'SUNSHINE', 'FOOTBALL', 'KEYBOARD', 'BACKPACK', 'FIREWORK', 'SANDWICH', 'TREASURE', 'VOLCANO', 'STARFISH'],
};

/** How many words the list holds, for the title screen's small print. */
export const WORD_COUNT = Object.values(WORDS_BY_LENGTH).reduce((sum, list) => sum + list.length, 0);

/**
 * Pick one word per level length, in order, with no repeats inside a game.
 * `lengths` is the list of word lengths, one per level; `random` is the seeded
 * generator, so the same seed deals the same five words.
 */
export function pickWords(lengths, random) {
  const used = new Set();
  return lengths.map((length) => {
    const pool = WORDS_BY_LENGTH[length].filter((word) => !used.has(word));
    const word = pool[Math.floor(random() * pool.length)];
    used.add(word);
    return word;
  });
}
