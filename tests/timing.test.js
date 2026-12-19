import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimingReference, laneStats, density } from '../docs/model/timing.js';
test('audio-clock grid reports ahead, center, behind, subdivisions and count-in', () => {
  const ref = new TimingReference({ bpm:120, subdivision:2, epoch:10 });
  assert.equal(ref.deviation(9.9), null); assert.equal(ref.deviation(10.5), 0);
  assert.ok(Math.abs(ref.deviation(10.48) + 20) < 1e-8); assert.ok(Math.abs(ref.deviation(10.52) - 20) < 1e-8);
  assert.equal(ref.deviation(10.25), 0); assert.throws(() => new TimingReference({ bpm:0 }), RangeError);
});
test('personal center needs eight steady hits and removes a constant offset without pretending to calibrate hardware', () => {
  const ref = new TimingReference({ epoch:2 });
  assert.equal(ref.align([2.1,2.6]),false);
  const times = Array.from({length:8},(_,i)=>2+i*.5+.08);
  assert.equal(ref.align(times),true); assert.equal(ref.aligned,true);
  assert.ok(Math.abs(ref.offset-.08)<1e-8); assert.ok(Math.abs(ref.deviation(6.6)-20)<1e-8);
});
test('center fitting handles the circular subdivision boundary and rejects unstable playing', () => {
  const ref = new TimingReference();
  assert.equal(ref.align(Array.from({length:8},(_,i)=>i*.5+.125+(i%2?.002:-.002))),true);
  assert.ok(Math.abs(ref.deviation(5.125))<.01);
  const unstable = new TimingReference();
  assert.equal(unstable.align(Array.from({length:8},(_,i)=>i*.5+(i%2?.08:.01))),false);
});
test('spread, center-band count and density reflect real observations; empty lanes have no curve', () => {
  const stats=laneStats([-30,-10,0,10,30].map(deviation=>({deviation})),20);
  assert.equal(stats.median,0); assert.equal(stats.within,3); assert.ok(Math.abs(stats.spread-44)<1e-8);
  assert.equal(laneStats([],20),null); assert.ok(density([],120).every(v=>v===0));
  const d=density([-40,-40,40,40],120); assert.ok(d[20]>d[30] && d[40]>d[30]);
});
