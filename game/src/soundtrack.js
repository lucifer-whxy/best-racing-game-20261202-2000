import {createRandom} from './random.js';

const url=name=>new URL('../assets/audio/'+name,import.meta.url).href;
async function get(name){
  const response=await fetch(url(name));
  if(!response.ok)throw Error(name+' '+response.status);
  return response;
}

// Only the selected score is streamed. The short radio sprite and the two
// crowd cues share decoded mono buffers across every circuit and restart.
export function soundtrack(ctx,master,noise,duck){
  const music=new Audio();music.loop=true;music.preload='none';
  const low=ctx.createBiquadFilter(),volume=ctx.createGain(),pan=ctx.createStereoPanner(),stands=ctx.createGain();
  low.type='lowpass';low.frequency.value=600;volume.gain.value=.55;stands.gain.value=0;
  ctx.createMediaElementSource(music).connect(low).connect(volume).connect(duck);
  pan.connect(stands).connect(master);
  const radio=ctx.createBiquadFilter(),radioLevel=ctx.createGain();
  radio.type='bandpass';radio.frequency.value=1350;radio.Q.value=.6;radioLevel.gain.value=1.7;
  radio.connect(ctx.createDynamicsCompressor()).connect(radioLevel).connect(master);
  const buffers={},rand=createRandom(835),cooldowns=new Map();
  let map={},song='',playingVoice=null,voicePriority=0,prior=null,previousRace=null,burstAt=-10;
  get('radio.json').then(r=>r.json()).then(v=>{map=v;}).catch(()=>{});
  for(const name of ['radio','stands','cheer']){
    get(name+(name==='radio'?'.webm':'.ogg')).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buffer=>{
      buffers[name]=buffer;
      if(name==='stands'){const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(pan);src.start();}
    }).catch(()=>{});
  }
  function silenceVoice(){
    if(playingVoice){playingVoice.stop();playingVoice=null;}
    duck.gain.cancelScheduledValues(ctx.currentTime);duck.gain.setTargetAtTime(1,ctx.currentTime,.08);
  }
  function call(key,priority=1){
    const clip=map[key],now=ctx.currentTime;
    if(!clip||!buffers.radio||(cooldowns.get(key)||0)>now||playingVoice&&priority<=voicePriority)return;
    silenceVoice();
    const src=ctx.createBufferSource();src.buffer=buffers.radio;src.connect(radio);
    playingVoice=src;voicePriority=priority;cooldowns.set(key,now+8);
    duck.gain.setTargetAtTime(.35,now,.033);
    duck.gain.setTargetAtTime(1,now+clip[1],.16);
    src.start(now,clip[0],clip[1]);src.onended=()=>{src.disconnect();if(playingVoice===src)playingVoice=null;};
  }
  function cheer(){
    if(!buffers.cheer||ctx.currentTime-burstAt<2)return;
    burstAt=ctx.currentTime;
    const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffers.cheer;
    src.playbackRate.value=.95+.1*rand();g.gain.value=.45;src.connect(g).connect(master);src.start();
    src.onended=()=>{src.disconnect();g.disconnect();};
  }
  function beep(freq,duration){
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.17,t);
    g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g).connect(master);o.start();o.stop(t+duration);
    o.onended=()=>{o.disconnect();g.disconnect();};
  }
  function whoosh(tier){
    const t=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
    src.buffer=noise;filter.type='bandpass';filter.frequency.setValueAtTime(650,t);
    filter.frequency.exponentialRampToValueAtTime(2400+tier*400,t+.15);
    g.gain.setValueAtTime(.26,t);g.gain.exponentialRampToValueAtTime(.001,t+.46+tier*.06);
    src.connect(filter).connect(g).connect(master);src.start();src.stop(t+.7);
    src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();};
  }
  function update(race,enabled){
    const t=ctx.currentTime,p=race.cars[0],garage=race.phase==='title';
    const selected=garage?'menu':race.track.id;
    if(song!==selected){song=selected;music.src=url(selected+'.ogg');music.play().catch(()=>{});}
    const muffled=garage||!enabled||p.pit||race.phase==='finished';
    low.frequency.setTargetAtTime(muffled?600:20000,t,.12);
    const final=p.completedLaps===race.goalLaps-1&&race.goalLaps>1;
    music.playbackRate+=( (final?1.08:1)-music.playbackRate)*.09;
    const f=race.track.sample(p.lapDistance).s/race.track.length;
    const stand=Math.max(0,1-Math.min(...[.015,.053,.48,.72,1.015].map(s=>Math.abs(f-s)))/.055);
    stands.gain.setTargetAtTime(enabled&&race.phase==='racing'?.33*stand:0,t,.10);
    pan.pan.setTargetAtTime(-.63*stand,t,.14);
    const state={phase:race.phase,count:race.countdownShown,launch:race.launched,pos:race.positions[0],
      near:p.nearMisses,turbo:p.turbo,jet:race.callout,off:p.offTrack,wear:p.wear,box:p.box,pit:!!p.pit,
      best:race.bestLap,lap:p.completedLaps,finish:p.finished};
    if(previousRace!==race){previousRace=race;prior=null;cooldowns.clear();silenceVoice();burstAt=-10;}
    if(prior&&enabled){
      if(state.phase==='countdown'&&state.count!==prior.count&&state.count>0)beep(440,.14);
      if(prior.phase==='countdown'&&state.phase==='racing'){beep(880,.36);call('start',2);}
      if(state.launch&&!prior.launch)call('perfectStart',3);
      if(state.turbo>0&&prior.turbo<=0)whoosh(p.boostTier||1);
      if(state.near>prior.near){beep(1319,.15);call('closePass',3);}
      if(state.jet!==prior.jet&&state.jet?.text==='VIOLET JET')call('driftBoost',3);
      if(state.phase==='racing'&&race.raceTime>2&&state.pos<prior.pos){
        if(state.pos===1||p.turbo>0&&p.boostTier===3)cheer();
        call(state.pos===1?'takeLead':'overtake',state.pos===1?3:1);
      }
      if(state.off&&!prior.off)call('offTrack');
      if(state.wear>.70&&prior.wear<=.70)call('tyreWarn',2);
      if(state.box&&!prior.box)call('boxThis',2);
      if(prior.pit&&!state.pit&&race.mode==='Grand Prix')call('pitOut',2);
      if(prior.best>0&&state.best<prior.best)call('bestLap',2);
      if(state.lap>prior.lap&&final)call('finalLap',4);
      if(state.finish&&!prior.finish){
        cheer();if(race.cars.length>1&&state.pos<=3)call(state.pos===1?'win':'podium',5);
      }
    }
    prior=state;
  }
  function visible(show){
    if(!show){music.pause();silenceVoice();}
    else if(song)music.play().catch(()=>{});
  }
  return {update,visible};
}

