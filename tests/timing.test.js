import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimingReference, laneStats, density } from '../docs/model/timing.js';
test('audio-clock grid reports ahead, center, behind, subdivisions and count-in', () => {
  const ref = new TimingReference({ bpm:120, subdivision:2, epoch:10, latencyMs:0 });
  assert.equal(ref.deviation(9.8), null); assert.equal(ref.deviation(10.5), 0);
  assert.ok(Math.abs(ref.deviation(10.48) + 20) < 1e-8); assert.ok(Math.abs(ref.deviation(10.52) - 20) < 1e-8);
  assert.equal(ref.deviation(10.25), 0); assert.throws(() => new TimingReference({ bpm:0 }), RangeError);
});
test('default 71 ms correction is subtracted; manual values do not recenter from playing', () => {
  const ref = new TimingReference({epoch:2});
  assert.ok(Math.abs(ref.deviation(2.571)) < 1e-8);
  assert.ok(Math.abs(ref.deviation(2.551) + 20) < 1e-8);
  assert.ok(Math.abs(ref.deviation(2.591) - 20) < 1e-8);
  ref.latencyMs = 51;
  assert.ok(Math.abs(ref.deviation(2.571) - 20) < 1e-8);
  assert.equal(ref.align, undefined);
  assert.throws(() => new TimingReference({latencyMs:-1}), RangeError);
  assert.throws(() => new TimingReference({latencyMs:NaN}), RangeError);
});
test('spread, center-band count and density reflect real observations; empty lanes have no curve', () => {
  const stats=laneStats([-30,-10,0,10,30].map(deviation=>({deviation})),20);
  assert.equal(stats.median,0); assert.equal(stats.within,3); assert.ok(Math.abs(stats.spread-44)<1e-8);
  assert.equal(laneStats([],20),null); assert.ok(density([],120).every(v=>v===0));
  const d=density([-40,-40,40,40],120); assert.ok(d[20]>d[30] && d[40]>d[30]);
});

test('visible clipped and ambiguous hits never contribute precise timing statistics',()=>{
  assert.equal(laneStats([{deviation:40,timingReliable:false}],20),null);
  assert.equal(laneStats([{deviation:40,timingReliable:false},{deviation:0,timingReliable:true}],20).median,0);
});
