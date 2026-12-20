import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LatencyMeasurement, loadLatency, saveLatency } from '../docs/model/latency.js';
test('click calibration measures absolute delay including delays beyond half a beat', () => {
  for (const delay of [0, .071, .3]) {
    const m = new LatencyMeasurement(5);
    m.times.forEach((time,i) => m.add({time:time+delay+(i%2?.001:0)}));
    const r=m.result(); assert.equal(r.ok,true); assert.ok(Math.abs(r.ms-delay*1000)<=1); assert.equal(r.matched,8);
  }
});
test('missing or doubled responses are excluded, never folded to another beat', () => {
  const m=new LatencyMeasurement(2);
  m.times.slice(0,7).forEach(time=>m.add({time:time+.071}));
  m.add({time:m.times[2]+.16});
  assert.equal(m.result().matched,6); assert.equal(m.result().ms,71);
  m.add({time:m.times[3]+.15}); assert.equal(m.result().ok,false);
});
test('calibration refuses silence, clipping, jitter and unrelated background hits', () => {
  assert.equal(new LatencyMeasurement(2).result().ok,false);
  for (const kind of ['clipped','jitter','noise']) {
    const m=new LatencyMeasurement(2);
    m.times.forEach((time,i)=>m.add({time:time+.071+(kind==='jitter'&&i%2?.04:0),clipped:kind==='clipped'&&i===3}));
    if(kind==='noise'){m.add({time:2.6});m.add({time:3.5});}
    assert.equal(m.result().ok,false,kind);
  }
});
test('latency defaults to the user preset and persists manual or measured values safely', () => {
  let raw=null;const storage={getItem:()=>raw,setItem:(key,value)=>{raw=value;}};
  assert.deepEqual(loadLatency(storage),{ms:71,source:'preset'});
  assert.equal(saveLatency({ms:83,source:'manual'},storage),true);
  assert.equal(loadLatency(storage).ms,83);
  raw='{"ms":-1,"source":"manual"}';assert.equal(loadLatency(storage).ms,71);
  const blocked={getItem(){throw Error();},setItem(){throw Error();}};
  assert.equal(loadLatency(blocked).ms,71);assert.equal(saveLatency({ms:71},blocked),false);
});

test('speaker and headphone corrections persist independently',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)};
  saveLatency({ms:71,source:'manual'},storage,'kit');saveLatency({ms:34,source:'manual'},storage,'pad');
  assert.equal(loadLatency(storage,'kit').ms,71);assert.equal(loadLatency(storage,'pad').ms,34);
});
