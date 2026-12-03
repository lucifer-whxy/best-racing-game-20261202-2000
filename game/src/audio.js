import { createRandom } from './random.js';
import { ART } from './config.js';

// Synthesised sound: an engine hum whose pitch follows speed, and a
// skid hiss when the tyres slide. Everything is built from oscillators,
// so there are no audio files; every call is guarded, so a browser with
// no audio (or one that refuses it) plays silently instead of breaking.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let skidSource = null;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = context.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 110;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      engineOsc2.start();

      // Skid: looped white noise through a high-pass filter.
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      const noise = createRandom(ART.seed);
      for (let i = 0; i < length; i += 1) data[i] = noise() * 2 - 1;
      skidSource = context.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = context.createBiquadFilter();
      skidFilter.type = 'highpass';
      skidFilter.frequency.value = 1200;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(context.destination);
      skidSource.start();
    } catch {
      context = null;
    }
  }

  return {
    /** Call from any user gesture; browsers only allow audio after one. */
    unlock() {
      ensure();
      if (context && context.state === 'suspended') {
        context.resume().catch(() => {});
      }
    },
    /** Engine pitch from speed (0..maxSpeed), skid hiss when sliding. */
    update(speed, maxSpeed, sliding, racing) {
      if (!context || !engineOsc) return;
      try {
        const ratio = Math.max(0, Math.min(1, speed / maxSpeed));
        const target = racing ? 0.045 + ratio * 0.05 : 0;
        engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(52 + ratio * 165, context.currentTime, 0.06);
        engineOsc2.frequency.setTargetAtTime(104 + ratio * 330, context.currentTime, 0.06);
        skidGain.gain.setTargetAtTime(sliding && racing ? 0.05 : 0, context.currentTime, 0.05);
      } catch {
        // Audio is decoration; never let it interrupt the game.
      }
    },
  };
}
