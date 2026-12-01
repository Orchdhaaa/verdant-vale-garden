// Verdant Vale — original sounds, all synthesized with WebAudio: no files,
// no network, just a few oscillators. Created lazily on the first user
// gesture, since browsers block audio before one.

/** Short blip shapes: frequency, length and slide, per game moment. */
const SOUNDS = {
  plant: { from: 320, to: 210, seconds: 0.12, type: 'triangle', gain: 0.12 },
  water: { from: 720, to: 340, seconds: 0.22, type: 'sine', gain: 0.10 },
  harvest: { from: 520, to: 780, seconds: 0.16, type: 'triangle', gain: 0.12 },
  coin: { from: 880, to: 1320, seconds: 0.14, type: 'sine', gain: 0.10 },
  error: { from: 180, to: 120, seconds: 0.18, type: 'square', gain: 0.05 },
  day: { from: 392, to: 523, seconds: 0.3, type: 'triangle', gain: 0.10 },
  rain: { from: 500, to: 240, seconds: 0.4, type: 'sine', gain: 0.08 },
};

/** Make the sound player. Nothing plays until `unlock()` runs on a gesture. */
export function createAudio() {
  let context = null;
  let muted = false;

  function unlock() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        if (AudioContext) context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
  }

  /** Play one named blip; silent when audio is unavailable or muted. */
  function play(name) {
    if (muted || !context) return;
    const shape = SOUNDS[name];
    if (!shape) return;
    try {
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = shape.type;
      oscillator.frequency.setValueAtTime(shape.from, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, shape.to), now + shape.seconds);
      gain.gain.setValueAtTime(shape.gain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + shape.seconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + shape.seconds + 0.02);
    } catch {
      // A blocked context stays silent; the game plays on regardless.
    }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { unlock, play, toggleMute, isMuted };
}
