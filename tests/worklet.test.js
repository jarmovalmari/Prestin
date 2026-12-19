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
