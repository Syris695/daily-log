let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

/**
 * Plays a brief, gentle ascending bell-like "twinkle" tone using the Web Audio API.
 * Skips entirely when soundEnabled is false.
 */
export function playCompletionTwinkle(soundEnabled: boolean): void {
  if (!soundEnabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Soft ascending triad (E6 -> G#6 -> B6) for a light bell-like twinkle (< 0.45s)
    const notes = [
      { freq: 1318.51, offset: 0, duration: 0.22, peak: 0.045 },
      { freq: 1661.22, offset: 0.055, duration: 0.24, peak: 0.05 },
      { freq: 1975.53, offset: 0.11, duration: 0.3, peak: 0.04 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.offset);

      gain.gain.setValueAtTime(0.0001, now + note.offset);
      gain.gain.linearRampToValueAtTime(note.peak, now + note.offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.offset + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.offset);
      osc.stop(now + note.offset + note.duration + 0.02);
    }
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
