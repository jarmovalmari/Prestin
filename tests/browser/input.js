// LOCAL SYNTHETIC TEST FIXTURE ONLY. Not deployed; never accesses hardware input.
const signalFixtures = import('./signal-fixtures.js');
window.fixture = {mode:'synthetic',kind:'snare',tracks:[],contexts:[],constraints:[],worklets:[],gaps:[]};
const ProductionNode = window.AudioWorkletNode;
window.AudioWorkletNode = class extends ProductionNode {
  constructor(context, ...args) { super(context, ...args); window.fixture.worklets.push(this); window.fixture.analysisContext = context;
    if (window.fixture.mode === 'loopback') {
      const loopback = context.createDelay(1); loopback.delayTime.value = .071; loopback.connect(this);
      const originalOscillator = context.createOscillator.bind(context);
      context.createOscillator = () => {
        const oscillator = originalOscillator(), connect = oscillator.connect.bind(oscillator);
        oscillator.connect = gain => { gain.connect(loopback); return connect(gain); };
        return oscillator;
      };
    } this.port.addEventListener('message',event=>{if(event.data.type==='discontinuity')window.fixture.gaps.push(event.data);}); }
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
    for (let hit = 0; hit < (fixture.mode === 'loopback' ? 0 : 10); hit++) {
      const start = Math.round((.25 + .5 * hit) * context.sampleRate);
      samples.set(drumSignal(kind,context.sampleRate,.3+.03*hit,13+hit*19),start);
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
