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
