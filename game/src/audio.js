import { createRandom } from './random.js';
import { ART } from './config.js';
import { soundtrack } from './soundtrack.js';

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
  let master,score,muted=false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master=context.createGain();master.gain.value=muted?0:.72;
      const limiter=context.createDynamicsCompressor();master.connect(limiter).connect(context.destination);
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
      const duck=context.createGain();duck.connect(master);engineGain.connect(duck);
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
      skidGain.connect(master);
      skidSource.start();
      score=soundtrack(context,master,buffer,duck);
      document.addEventListener('visibilitychange',()=>{
        score.visible(!document.hidden);
        if(document.hidden)context.suspend().catch(()=>{});
        else context.resume().catch(()=>{});
      });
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
    toggle(){muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.72,context.currentTime,.025);return muted;},
    update(speed, maxSpeed, sliding, enabled,race) {
      if (!context || !engineOsc) return;
      try {
        const ratio = Math.max(0, Math.min(1.4, speed / maxSpeed));
        const racing=enabled&&race.phase==='racing';
        score?.update(race,enabled);
        const grid=enabled&&race.phase==='countdown',p=race.cars[0];
        const target = racing||grid ? 0.027 + ratio * 0.032 : 0;
        engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
        const rev=grid?(race.launchRPM||0):ratio*.64+(ratio*4.65%1)*.36;
        engineOsc.frequency.setTargetAtTime(52+rev*170,context.currentTime,.06);
        engineOsc2.frequency.setTargetAtTime(104+rev*340,context.currentTime,.06);
        skidGain.gain.setTargetAtTime(racing&&(sliding||p.offTrack||p.surface==='sand')?.055:0,context.currentTime,.05);
      } catch {
        // Audio is decoration; never let it interrupt the game.
      }
    },
  };
}
