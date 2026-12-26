import type { TraceEventType } from '../types';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
const activeNodes = new Set<AudioScheduledSourceNode>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

export function unlockSimulationAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (masterGain && audioCtx) {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime);
    }
  } catch {
    // Ignore audio context restrictions in restricted environments
  }
}

export function stopSimulationAudio(): void {
  try {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(0.0001, now, 0.02);

    activeNodes.forEach((node) => {
      try {
        node.stop(now + 0.05);
      } catch {
        // Ignore already-stopped nodes
      }
    });
    activeNodes.clear();
  } catch {
    // Ignore cleanup errors
  }
}

function scheduleTone(
  ctx: AudioContext,
  destination: AudioNode,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    startOffsetSec?: number;
    durationSec: number;
    peakGain: number;
    filterHz?: number;
  }
): void {
  const start = ctx.currentTime + (opts.startOffsetSec ?? 0);
  const dur = Math.max(0.035, opts.durationSec);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freqStart, start);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), start + dur);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(opts.peakGain, start + Math.min(0.014, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  if (opts.filterHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterHz, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(destination);
  activeNodes.add(osc);
  osc.onended = () => {
    activeNodes.delete(osc);
  };

  osc.start(start);
  osc.stop(start + dur + 0.015);
}

// Pentatonic steps in Hz for clean, pleasant depth scaling
const DEPTH_NOTES = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export function playTraceStepSound(
  eventType: TraceEventType,
  depth: number,
  speed: number
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx || !masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(0.85, now);

    const rateScale = speed >= 4 ? 0.42 : speed >= 2 ? 0.65 : speed <= 0.5 ? 1.15 : 1;
    const baseFreq = DEPTH_NOTES[Math.abs(depth) % DEPTH_NOTES.length];

    switch (eventType) {
      case 'select_course': {
        scheduleTone(ctx, masterGain, {
          type: 'sine',
          freqStart: 440,
          freqEnd: 466,
          durationSec: 0.08 * rateScale,
          peakGain: 0.055,
        });
        break;
      }

      case 'check_candidate': {
        scheduleTone(ctx, masterGain, {
          type: 'triangle',
          freqStart: baseFreq,
          freqEnd: baseFreq * 1.03,
          durationSec: 0.075 * rateScale,
          peakGain: 0.045,
          filterHz: 1800,
        });
        break;
      }

      case 'assign': {
        scheduleTone(ctx, masterGain, {
          type: 'sine',
          freqStart: baseFreq,
          durationSec: 0.11 * rateScale,
          peakGain: 0.085,
        });
        scheduleTone(ctx, masterGain, {
          type: 'triangle',
          freqStart: baseFreq * 1.5,
          startOffsetSec: 0.045 * rateScale,
          durationSec: 0.14 * rateScale,
          peakGain: 0.07,
          filterHz: 2400,
        });
        break;
      }

      case 'conflict_student':
      case 'conflict_room':
      case 'conflict_capacity': {
        scheduleTone(ctx, masterGain, {
          type: 'triangle',
          freqStart: 196,
          freqEnd: 155,
          durationSec: 0.095 * rateScale,
          peakGain: 0.08,
          filterHz: 650,
        });
        scheduleTone(ctx, masterGain, {
          type: 'sine',
          freqStart: 146,
          freqEnd: 123,
          startOffsetSec: 0.05 * rateScale,
          durationSec: 0.095 * rateScale,
          peakGain: 0.065,
        });
        break;
      }

      case 'backtrack': {
        scheduleTone(ctx, masterGain, {
          type: 'sine',
          freqStart: 370,
          freqEnd: 215,
          durationSec: 0.14 * rateScale,
          peakGain: 0.075,
        });
        break;
      }

      case 'goal_reached': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, idx) => {
          scheduleTone(ctx, masterGain!, {
            type: idx === chord.length - 1 ? 'triangle' : 'sine',
            freqStart: freq,
            startOffsetSec: idx * 0.065,
            durationSec: idx === chord.length - 1 ? 0.38 : 0.22,
            peakGain: 0.085,
            filterHz: 3200,
          });
        });
        break;
      }

      case 'no_solution': {
        scheduleTone(ctx, masterGain, {
          type: 'triangle',
          freqStart: 293.66,
          freqEnd: 261.63,
          durationSec: 0.18,
          peakGain: 0.08,
          filterHz: 900,
        });
        scheduleTone(ctx, masterGain, {
          type: 'triangle',
          freqStart: 220,
          freqEnd: 174.61,
          startOffsetSec: 0.12,
          durationSec: 0.26,
          peakGain: 0.08,
          filterHz: 800,
        });
        break;
      }
    }
  } catch {
    // Fail silently if Web Audio API is unavailable
  }
}
