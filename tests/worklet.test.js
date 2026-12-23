import { test } from 'node:test';
import assert from 'node:assert/strict';
// Import the actual production worklet with only its host globals substituted.
let Processor;
globalThis.AudioWorkletProcessor=class{constructor(){this.messages=[];this.port={postMessage:message=>this.messages.push(message)};}};
globalThis.sampleRate=48000;globalThis.currentFrame=24000;
globalThis.registerProcessor=(name,processor)=>{assert.equal(name,'prestin-onsets');Processor=processor;};
await import('../docs/audio/processor.js');
test('worklet emits absolute audio timestamps, meters, and only silent output',()=>{
  const processor=new Processor({processorOptions:{sensitivity:55}});
  for(let n=0;n<100;n++){
    const input=new Float32Array(128),output=new Float32Array(128).fill(1);
    if(n===10)input[0]=.8;
    globalThis.currentFrame=24000+n*128;
    assert.equal(processor.process([[input]],[[output]]),true);
    assert.ok(output.every(sample=>sample===0));
  }
  const hits=processor.messages.filter(m=>m.type==='hit');assert.equal(hits.length,1);
  assert.ok(Math.abs(hits[0].time-(24000+1280)/48000)<.002);
  assert.ok(hits[0].sampleIndex>=24000);assert.ok(processor.messages.some(m=>m.type==='levels'));
});
test('worklet signals sample discontinuity and accepts sensitivity updates',()=>{
  const processor=new Processor({});globalThis.currentFrame=0;
  processor.process([[new Float32Array(128)]],[[new Float32Array(128)]]);
  globalThis.currentFrame=1000;processor.process([[new Float32Array(128)]],[[new Float32Array(128)]]);
  assert.ok(processor.messages.some(m=>m.type==='discontinuity'));
  processor.port.onmessage({data:{type:'sensitivity',value:88}});assert.equal(processor.detector.sensitivity,88);
});
test('empty startup quanta and a brief input gap recover without inventing timestamps or terminating',()=>{
  const p=new Processor({});let frame=0;
  for(let i=0;i<20;i++){globalThis.currentFrame=frame;p.process([[]],[[new Float32Array(128)]]);frame+=128;}
  assert.equal(p.messages.filter(m=>m.type==='discontinuity').length,0);
  for(let i=0;i<12;i++){globalThis.currentFrame=frame;p.process([[new Float32Array(128)]],[[new Float32Array(128)]]);frame+=128;}
  globalThis.currentFrame=frame;assert.equal(p.process([[]],[[new Float32Array(128)]]),true);frame+=128;
  const onset=frame;
  for(let i=0;i<40;i++){const block=new Float32Array(128);if(i===0)block[0]=.8;globalThis.currentFrame=frame;assert.equal(p.process([[block]],[[new Float32Array(128)]]),true);frame+=128;}
  const gaps=p.messages.filter(m=>m.type==='discontinuity');assert.equal(gaps.length,1);assert.equal(gaps[0].recovered,true);
  const hits=p.messages.filter(m=>m.type==='hit');assert.equal(hits.length,1);assert.ok(Math.abs(hits[0].time-onset/48000)<.002);assert.ok(hits[0].features);
});
test('variable block sizes are not discontinuities when sample positions remain contiguous',()=>{
  const p=new Processor({});let frame=0;
  for(const size of [128,256,64,128,512]){globalThis.currentFrame=frame;p.process([[new Float32Array(size)]],[[new Float32Array(size)]]);frame+=size;}
  assert.equal(p.messages.filter(m=>m.type==='discontinuity').length,0);
});

test('duplicate render timestamps are discarded, not treated as a clock reset',()=>{
  const p=new Processor({});const block=new Float32Array(128);
  for(const frame of [0,128,128,384,512,640]){globalThis.currentFrame=frame;assert.equal(p.process([[block]],[[new Float32Array(128)]]),true);}
  const gaps=p.messages.filter(m=>m.type==='discontinuity');assert.equal(gaps.length,1);
  assert.equal(gaps[0].gapFrames,128);assert.equal(gaps[0].clockReset,false);
});
test('a true backward clock jump is reported separately from a duplicate quantum',()=>{
  const p=new Processor({});for(const frame of [5000,5128,1000]){globalThis.currentFrame=frame;p.process([[new Float32Array(128)]],[[new Float32Array(128)]]);}
  assert.equal(p.messages.find(m=>m.type==='discontinuity').clockReset,true);
  assert.ok(p.messages.some(m=>m.type==='levels' && m.time<.03));
});

test('pad mode rejects speaker tones while keeping pad strikes on and near clicks',async()=>{
  const {isSpeakerClick}=await import('../docs/dsp/click-filter.js');
  for(const offset of [0,.02,-.02,.04,-.04]) {
    const p=new Processor({processorOptions:{mode:'pad',sensitivity:55}});
    const signal=new Float32Array(48000*2);let seed=37;
    for(const time of [.2,.7,1.2]) for(let i=0;i<1536;i++) {
      const t=i/48000,amp=t<.025?.08*Math.min(1,t/.001)*Math.exp(-Math.max(0,t-.001)/.0032):0;
      signal[Math.round(time*48000)+i]+=amp*Math.sin(2*Math.PI*1400*t);
    }
    const padTime=.7+offset;
    for(let i=0;i<4800;i++){seed=(1664525*seed+1013904223)>>>0;signal[Math.round(padTime*48000)+i]+=.25*(seed/2147483648-1)*Math.exp(-i/48000/.008);}
    for(let frame=0;frame<signal.length;frame+=128){globalThis.currentFrame=frame;p.process([[signal.subarray(frame,frame+128)]],[[new Float32Array(128)]]);}
    const hits=p.messages.filter(m=>m.type==='hit'&&!isSpeakerClick(m,{epoch:.2,step:.5}));
    assert.equal(hits.length,1,`${offset}: ${hits.map(h=>h.time)}`);
    assert.ok(Math.abs(hits[0].time-padTime)<.008,`${offset}: ${hits[0].time}`);
  }
});

test('short input gaps preserve the decay gate and do not duplicate a ringing bass strike',()=>{
  const p=new Processor({});const input=new Float32Array(48000);
  for(let i=9600;i<input.length;i++){const t=(i-9600)/48000;input[i]=.6*Math.cos(2*Math.PI*55*t)*Math.exp(-t/.4);}
  for(let frame=0;frame<input.length;frame+=128){globalThis.currentFrame=frame;
    if(frame===14464)p.process([[]],[[new Float32Array(128)]]);
    else p.process([[input.subarray(frame,frame+128)]],[[new Float32Array(128)]]);
  }
  assert.equal(p.messages.filter(m=>m.type==='hit').length,1);
  assert.equal(p.messages.filter(m=>m.type==='discontinuity').length,1);
});
test('worklet retains quiet hat attacks while a much louder bass body decays',()=>{
  const p=new Processor({}),rate=48000,input=new Float32Array(rate*2);let seed=17;
  for(let i=rate*.2;i<input.length;i++){const t=i/rate-.2;input[i]+=.65*Math.cos(2*Math.PI*55*t)*Math.exp(-t/.5);}
  const times=[.325,.45,.575,.7,.825,.95];
  for(const time of times)for(let i=0;i<rate*.06;i++){seed=(1664525*seed+1013904223)>>>0;input[Math.round(time*rate)+i]+=.045*(seed/2147483648-1)*Math.exp(-i/rate/.009);}
  for(let frame=0;frame<input.length;frame+=128){globalThis.currentFrame=frame;p.process([[input.subarray(frame,frame+128)]],[[new Float32Array(128)]]);}
  const hits=p.messages.filter(m=>m.type==='hit');assert.equal(hits.length,7);
  for(const time of times)assert.ok(hits.some(h=>Math.abs(h.time-time)<.008 && h.attackBands?.[3]>.8));
});
test('a quiet hat survives a kick 44 ms earlier and a louder hat 85 ms earlier',async()=>{
  const {drumSignal}=await import('./browser/signal-fixtures.js');
  const {trainKit,classifyHit,INSTRUMENTS}=await import('../docs/dsp/classifier.js');
  const {extractFeatures}=await import('../docs/dsp/features.js');
  const {profile}=trainKit(Object.fromEntries(INSTRUMENTS.map(id=>[id,Array.from({length:6},(_,i)=>
    extractFeatures(drumSignal(id,48000,.4,13+i*19).subarray(0,1536),48000))])));
  for(const [kind,delay] of [['kick',.044],['hat',.085],['snare',.125]]){
    const p=new Processor({}), input=new Float32Array(48000);
    input.set(drumSignal(kind,48000,.65),9600);
    drumSignal('hat',48000,.11,37).forEach((x,i)=>input[9600+Math.round(delay*48000)+i]+=x);
    for(let i=0;i<input.length;i+=128){globalThis.currentFrame=i;p.process([[input.subarray(i,i+128)]],[[new Float32Array(128)]]);}
    const hits=p.messages.filter(m=>m.type==='hit');
    assert.equal(hits.length,2,kind);
    assert.ok(Math.abs(hits[1].time-.2-delay)<.004);
    const hat=hits[1];
    assert.deepEqual(classifyHit(hat.features,profile,hat.clipped,hat.attackBands).instruments,['hat'],kind);
  }
});
