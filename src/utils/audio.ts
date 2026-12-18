// Web Audio API offline sound generator for Rep Tempo & Rest Timers

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTick(frequency = 600, duration = 0.05, type: OscillatorType = 'sine', volume = 0.3) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);

    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.error('Audio playTick error', e);
  }
}

export function playConcentricCue() {
  playTick(880, 0.08, 'triangle', 0.4);
  vibrateDevice([40]);
}

export function playEccentricTick(second: number) {
  // Lower pitch ticks counting 1, 2, 3, 4
  const freq = 440 + second * 20;
  playTick(freq, 0.04, 'sine', 0.25);
  vibrateDevice([20]);
}

export function playTimerWarning() {
  playTick(523.25, 0.12, 'square', 0.3); // C5
  vibrateDevice([50, 50, 50]);
}

export function playTimerFinish() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    // Triple rising chime
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
      setTimeout(() => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }, index * 120);
    });

    vibrateDevice([100, 80, 150]);
  } catch (e) {
    console.error('Audio finish error', e);
  }
}

export function vibrateDevice(pattern: number | number[]) {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignored if device doesn't support
    }
  }
}
