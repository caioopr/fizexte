/** Desktop notification (silently skipped when unavailable). */
export function notify(title, body) {
  try { new Notification(title, { body }); } catch { /* notifications unavailable */ }
}

/** Short 8-bit style arpeggio. */
export function chime() {
  try {
    const ctx = new AudioContext();
    [523, 659, 784, 1047].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = frequency;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const at = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0.06, at);
      gain.gain.setValueAtTime(0, at + 0.1);
      osc.start(at);
      osc.stop(at + 0.12);
    });
  } catch { /* no audio */ }
}
