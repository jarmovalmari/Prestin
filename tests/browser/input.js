// LOCAL SYNTHETIC TEST FIXTURE ONLY. Not deployed; never accesses hardware input.
const signalFixtures = import('./signal-fixtures.js');
window.fixture = {mode:'synthetic',kind:'snare',tracks:[],contexts:[],constraints:[],worklets:[],gaps:[],hits:[]};
const ProductionNode = window.AudioWorkletNode;
window.AudioWorkletNode = class extends ProductionNode {
  constructor(context, ...args) { super(context, ...args); window.fixture.worklets.push(this); window.fixture.analysisContext = context;
    if (['loopback','speaker'].includes(window.fixture.mode)) {
      const loopback = context.createDelay(1); loopback.delayTime.value = window.fixture.mode === 'speaker' ? .025 : .071; loopback.connect(this);
      const originalOscillator = context.createOscillator.bind(context);
      context.createOscillator = () => {
        const oscillator = originalOscillator(), connect = oscillator.connect.bind(oscillator);
        if(window.fixture.mode === 'speaker') {
          const start = oscillator.start.bind(oscillator);
          oscillator.start = time => {
            if(window.fixture.padEnabled) {
              const buffer=context.createBuffer(1,Math.round(context.sampleRate*.08),context.sampleRate),data=buffer.getChannelData(0);
              let seed=31;for(let i=0;i<data.length;i++){seed=(1664525*seed+1013904223)>>>0;data[i]=.25*(seed/2147483648-1)*Math.exp(-i/context.sampleRate/.008);}
              const source=context.createBufferSource();source.buffer=buffer;source.connect(this);
              source.start(time+.025+(window.fixture.padGenerated++%2?.02:0));
              source.onended=()=>source.disconnect();
            }
            start(time);
          };
        }
        oscillator.connect = gain => { gain.connect(loopback); return connect(gain); };
        return oscillator;
      };
    } this.port.addEventListener('message',event=>{if(event.data.type==='discontinuity')window.fixture.gaps.push(event.data);if(event.data.type==='hit')window.fixture.hits.push({time:event.data.time,clickSimilarity:event.data.clickSimilarity,peak:event.data.peak});}); }
};
window.fixture.emitGap = () => {
  const fixture = window.fixture;
  fixture.worklets.at(-1).port.onmessage({data:{type:'discontinuity',time:fixture.analysisContext.currentTime,recovered:true,gapFrames:128,clockReset:false}});
};
navigator.mediaDevices.getUserMedia = async constraints => {
  const fixture = window.fixture;
  fixture.constraints.push(constraints);
  if (fixture.mode === 'denied') throw new DOMException('Test denial', 'NotAllowedError');
  if (fixture.mode === 'pending') await new Promise(resolve => { fixture.grant = resolve; });
  const context = new AudioContext(); fixture.contexts.push(context); const resumed = context.resume();
  const {drumSignal} = await signalFixtures; await resumed;
  const destination = context.createMediaStreamDestination(), delay = context.createDelay(1);
  delay.connect(destination); let source;
  const rebuild = kind => {
    fixture.kind = kind;
    if (source) { source.stop(); source.disconnect(); }
    const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate), samples = buffer.getChannelData(0);
    if(kind==='groove'){
      for(let i=0;i<22;i++){
        const snare=i%4===2, time=.18+i*.25+(snare?.036:0);
        samples.set(drumSignal(snare?'snare':i%4?'hat':'kick',context.sampleRate,.4,31+i),Math.round(time*context.sampleRate));
      }
    }
    for (let hit = 0; hit < (kind==='groove'||['loopback','speaker'].includes(fixture.mode) ? 0 : 10); hit++) {
      const start = Math.round((.25 + .5 * hit) * context.sampleRate);
      if(kind==='chords'){
        const pattern=[['kick'],['kick'],['kick','snare'],['kick','hat'],['snare','hat'],['kick','snare','hat']];
        for(const [j,id] of (pattern[hit]??[]).entries()){
          const wave=drumSignal(id,context.sampleRate,.24,137+41*j);
          for(let i=0;i<wave.length;i++)samples[start+i]+=wave[i];
        }
        continue;
      }
      const strike=drumSignal(kind,context.sampleRate,.3+.03*hit,13+hit*19);
      samples.set(fixture.loud ? strike.map(x=>Math.max(-1,Math.min(1,x*15))) : strike,start);
    }
    source=context.createBufferSource(); source.buffer=buffer; source.loop=true; source.connect(delay); source.start();
  };
  fixture.setInstrument = rebuild; fixture.shift = value => { delay.delayTime.value = value; };
  rebuild(fixture.kind);
  const tracks=destination.stream.getTracks(); fixture.tracks.push(...tracks);
  for (const track of tracks) {
    const original=track.stop.bind(track);
    track.stop=()=>{original();source.stop();void context.close();};
  }
  return destination.stream;
};
