import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PulseTracker} from '../docs/model/pulse.js';

test('a steady snare offset stays visible against kick and hat timing',()=>{
  for(const bpm of [85,100,120,140]){
    const tracker=new PulseTracker(2);
    for(let i=0;i<28;i++){
      const time=10+i*30/bpm;
      tracker.add(time+Math.sin(i)*.005,i%4===0?['kick','hat']:['hat']);
      if(i%4===2)tracker.add(time+.065,['snare']);
    }
    const ref=tracker.reference;
    assert.equal(ref?.source,'kick/hat');
    assert.ok(Math.abs(ref.bpm-bpm)<=1);
    assert.ok(Math.abs(ref.deviation(10+28*30/bpm+.03)-30)<6);
    assert.ok(Math.abs(ref.deviation(10+28*30/bpm-.03)+30)<6);
  }
});
test('withholds tempo for sparse, clipped, irregular and stale audio',()=>{
  const tracker=new PulseTracker(2);
  for(let i=0;i<7;i++)assert.equal(tracker.add(i*.25,['hat']),null);
  for(let i=7;i<11;i++)assert.equal(tracker.add(i*.25,['hat'],true),null);
  for(const t of [4,4.173,4.534,4.988,5.09,5.26,5.79,6.42,6.68,6.95])tracker.add(t,['unknown']);
  assert.equal(tracker.reference,null);
  for(let i=0;i<24;i++)tracker.add(10+i*.25,['pad']);
  assert.equal(tracker.reference.bpm,120);
  tracker.expire(18);assert.equal(tracker.reference,null);
});
test('adapts to a new tempo after a break and does not double-count unison hits',()=>{
  const tracker=new PulseTracker(2);
  for(const [start,step] of [[0,.25],[12,.3]]){
    for(let i=0;i<20;i++)tracker.add(start+i*step,['kick','snare','hat']);
    assert.equal(tracker.hits.length,20);
    assert.equal(tracker.reference.bpm,30/step);
  }
});
