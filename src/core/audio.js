/**
 * KINETIC · 律动 — Subtle Tactile Web Audio Feedback
 * Safe across all browsers and non-DOM runtimes (degrades gracefully without AudioContext).
 */

import { getState } from './store.js';

let audioCtx = null;

function isSoundAllowed(enabledOverride) {
  if (typeof enabledOverride === 'boolean') return enabledOverride;
  try {
    return getState()?.settings?.soundEnabled !== false;
  } catch {
    return true;
  }
}

function getAudioContext() {
  if (typeof globalThis === 'undefined') return null;
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return null;

  try {
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function scheduleTone(ctx, {
  freqStart,
  freqEnd = freqStart,
  type = 'sine',
  startOffset = 0,
  duration = 0.12,
  peakGain = 0.12,
  attack = 0.006,
}) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.015);
}

/**
 * Subtle tactile woodblock / mechanical click for set completion & check-in.
 */
export function playCheckTick(enabledOverride) {
  if (!isSoundAllowed(enabledOverride)) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    scheduleTone(ctx, {
      freqStart: 780,
      freqEnd: 390,
      type: 'triangle',
      startOffset: 0,
      duration: 0.048,
      peakGain: 0.11,
      attack: 0.003,
    });
    scheduleTone(ctx, {
      freqStart: 1320,
      freqEnd: 880,
      type: 'sine',
      startOffset: 0.004,
      duration: 0.032,
      peakGain: 0.045,
      attack: 0.002,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Gentle warm harmonic double chime when rest timer finishes.
 */
export function playTimerDone(enabledOverride) {
  if (!isSoundAllowed(enabledOverride)) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    // Warm fifth interval: E5 -> B5 with subtle harmonic overtone
    scheduleTone(ctx, {
      freqStart: 659.25,
      type: 'sine',
      startOffset: 0,
      duration: 0.34,
      peakGain: 0.11,
      attack: 0.012,
    });
    scheduleTone(ctx, {
      freqStart: 1318.5,
      type: 'sine',
      startOffset: 0,
      duration: 0.22,
      peakGain: 0.03,
      attack: 0.01,
    });
    scheduleTone(ctx, {
      freqStart: 987.77,
      type: 'sine',
      startOffset: 0.15,
      duration: 0.48,
      peakGain: 0.12,
      attack: 0.012,
    });
    scheduleTone(ctx, {
      freqStart: 1975.53,
      type: 'sine',
      startOffset: 0.15,
      duration: 0.28,
      peakGain: 0.025,
      attack: 0.01,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Refined subtle ascending triad chord for Personal Record (PR) celebration.
 */
export function playPRFanfare(enabledOverride) {
  if (!isSoundAllowed(enabledOverride)) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    // Ascending C major 9 shimmer: C5 -> E5 -> G5 -> D6/C6
    const notes = [
      { freq: 523.25, offset: 0.0, dur: 0.42, gain: 0.09 },
      { freq: 659.25, offset: 0.085, dur: 0.44, gain: 0.095 },
      { freq: 783.99, offset: 0.17, dur: 0.48, gain: 0.1 },
      { freq: 1046.5, offset: 0.26, dur: 0.62, gain: 0.11 },
    ];

    for (const n of notes) {
      scheduleTone(ctx, {
        freqStart: n.freq,
        type: 'triangle',
        startOffset: n.offset,
        duration: n.dur,
        peakGain: n.gain,
        attack: 0.014,
      });
      scheduleTone(ctx, {
        freqStart: n.freq * 2,
        type: 'sine',
        startOffset: n.offset,
        duration: n.dur * 0.65,
        peakGain: n.gain * 0.22,
        attack: 0.014,
      });
    }
    return true;
  } catch {
    return false;
  }
}
