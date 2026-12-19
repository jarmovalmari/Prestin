import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Session,formatDuration} from '../docs/model/session.js';
import {readHistory,saveSummary,readSensitivity,saveSensitivity,clearHistory} from '../docs/model/storage.js';
const memory=()=>{ const values=new Map(); return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}; };
test('session uses audio timestamps, keeps bounded timeline and full count',()=>{
  const session=new Session(5,{sampleRate:48000},55);
  for(let i=0;i<72000;i++) session.addHit({time:5+i*.05,peak:.5});
  assert.equal(session.count,72000); assert.ok(session.events.length<=241);
  session.addLevels({time:3605,peak:1,clippedSamples:12,samples:4800});
  const summary=session.summary();
  assert.equal(summary.duration,3600); assert.equal(summary.clippedSamples,12);
  assert.equal(summary.detectedTransients,72000); assert.equal(summary.events,undefined);
  session.trim(4000); assert.equal(session.events.length,0);
});
test('ignores events from before the session and tracks sensitivity changes',()=>{
  const s=new Session(3,{},55); s.addHit({time:2,peak:1}); assert.equal(s.count,0);
  s.setSensitivity(55);s.setSensitivity(60);assert.equal(s.summary().sensitivityChanges,1);
});
test('history is capped, export summary contains no raw audio and clear works',()=>{
  const storage=memory();
  for(let i=0;i<25;i++) assert.equal(saveSummary(new Session(0,{},55).summary(),storage),true);
  assert.equal(readHistory(storage).length,20); assert.equal(clearHistory(storage),true);
  assert.deepEqual(readHistory(storage),[]);
});
test('storage failures and corrupt data do not break listening',()=>{
  const broken={getItem(){throw Error();},setItem(){throw Error();},removeItem(){throw Error();}};
  assert.equal(readSensitivity(broken),55);assert.deepEqual(readHistory(broken),[]);
  assert.equal(saveSummary({},broken),false);assert.equal(saveSensitivity(22,broken),false);
  assert.equal(clearHistory(broken),false);
  const storage=memory();storage.setItem('prestin.history.v1','{"bad":true}');
  storage.setItem('prestin.sensitivity.v1','oops');
  assert.deepEqual(readHistory(storage),[]);assert.equal(readSensitivity(storage),55);
});
test('sensitivity and durations preserve meaningful zero values',()=>{
  const storage=memory();assert.equal(readSensitivity(storage),55);
  saveSensitivity(0,storage);assert.equal(readSensitivity(storage),0);
  assert.equal(formatDuration(3601.8),'60:01');assert.equal(formatDuration(-5),'00:00');
});
test('blocked localStorage getter is contained inside storage operations',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new DOMException('Blocked','SecurityError');}});
  try {assert.equal(readSensitivity(),55);assert.deepEqual(readHistory(),[]);assert.equal(saveSummary({}),false);assert.equal(saveSensitivity(22),false);assert.equal(clearHistory(),false);}
  finally {if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;}
});
