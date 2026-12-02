// Sound, synthesized with WebAudio: no audio files, no network. The context is
// created on the first user gesture (a browser rule), and every call before that
// is silently skipped, so the title screen stays quiet until the player starts.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, startAt, duration, type, volume) {
    const audio = ensure();
    if (audio === null) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audio.currentTime + startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + startAt + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + startAt);
      oscillator.stop(audio.currentTime + startAt + duration);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    /** Call from a user gesture so the browser lets sound start. */
    ensure,
    /** A correct letter: two notes climbing. */
    correct() {
      tone(660, 0, 0.09, 'sine', 0.18);
      tone(880, 0.08, 0.12, 'sine', 0.18);
    },
    /** A wrong letter: one low buzz. */
    wrong() {
      tone(160, 0, 0.25, 'sawtooth', 0.12);
    },
    /** A finished word: a little three-note arpeggio. */
    complete() {
      tone(523, 0, 0.1, 'sine', 0.18);
      tone(659, 0.09, 0.1, 'sine', 0.18);
      tone(784, 0.18, 0.16, 'sine', 0.18);
    },
    /** A menu tap. */
    click() {
      tone(440, 0, 0.06, 'sine', 0.12);
    },
  };
}
