// Tiny original sound effects synthesized with WebAudio — no audio files, no
// network. Sounds start only after the first user gesture (browser policy) and
// can be muted with the M key or the speaker button.

let context = null;
let muted = false;

/** Create/resume the audio context; call from a click or key handler. */
export function unlockAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
}

/** Flip the mute flag; returns the new state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, seconds, type = 'sine', gain = 0.12) {
  if (!context || muted) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(context.destination);
  osc.start(now);
  osc.stop(now + seconds);
}

/** A soft paper flick when a card leaves the hand. */
export function soundPlayCard() {
  tone(620, 980, 0.09, 'triangle', 0.07);
}

/** A low thud scaled by how hard the hit landed. */
export function soundDamage(amount) {
  tone(160 + amount * 6, 55, 0.22, 'sawtooth', Math.min(0.2, 0.08 + amount * 0.012));
}

/** A bright chime for healing and armor. */
export function soundMend() {
  tone(523, 784, 0.18, 'sine', 0.09);
}

/** The Ninth Bell: victory tolls high, defeat tolls low. */
export function soundBell(won) {
  tone(won ? 880 : 220, won ? 660 : 165, 0.9, 'sine', 0.16);
  setTimeout(() => tone(won ? 1174 : 174, won ? 880 : 130, 1.1, 'sine', 0.12), 180);
}
