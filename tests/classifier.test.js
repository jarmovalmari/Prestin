import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractFeatures, FeatureWindows, novelBands } from '../docs/dsp/features.js';
import { INSTRUMENTS, classifyHit, classify, trainKit, validProfile } from '../docs/dsp/classifier.js';
import { drumSignal } from './browser/signal-fixtures.js';
import { loadKit, saveKit } from '../docs/model/kit.js';
const features=(id,seed=7,amplitude=.6,rate=48000)=>extractFeatures(drumSignal(id,rate,amplitude,seed).subarray(0,Math.round(rate*.032)),rate);
const samples=()=>Object.fromEntries(INSTRUMENTS.map(id=>[id,Array.from({length:6},(_,i)=>features(id,13+i*19,.2+i*.1))]));
test('kit uses held-out examples and recognizes independent synthetic timbres across gain changes',()=>{
  const result=trainKit(samples());assert.equal(result.ok,true);assert.equal(result.matched,6);
  for(const id of INSTRUMENTS)for(const gain of [.1,.4,.8])assert.equal(classify(features(id,303,gain),result.profile).instrument,id);
  assert.equal(classify(features('kick'),result.profile,true).instrument,'unknown');
});
test('classification rejects uncalibrated, invalid, ambiguous and mixed template features',()=>{
  const {profile}=trainKit(samples());assert.equal(classify(features('kick'),null).instrument,'unknown');
  assert.equal(classify([NaN],profile).instrument,'unknown');
  const mixed=profile.classes.kick.center.map((v,i)=>(v+profile.classes.hat.center[i])*.5);
  assert.equal(classify(mixed,profile).instrument,'unknown');
  assert.equal(classify(new Array(8).fill(1),profile).instrument,'unknown');
});
test('indistinguishable kit examples fail validation rather than inventing confidence',()=>{
  const identical=Object.fromEntries(INSTRUMENTS.map(id=>[id,Array.from({length:6},()=>features('kick'))]));
  assert.equal(trainKit(identical).ok,false);assert.equal(trainKit({}).ok,false);
});
test('features are gain invariant, finite at both input rates, and include transient shape',()=>{
  for(const rate of [44100,48000]){
    const a=features('snare',42,.2,rate),b=features('snare',42,.7,rate);
    assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6));assert.equal(a.length,8);
    const reversed=Float32Array.from(drumSignal('snare',rate,.6,42).subarray(0,Math.round(rate*.032))).reverse();
    const other=extractFeatures(reversed,rate);assert.ok(Math.abs(a[6]-other[6])>.1);
  }
  assert.equal(extractFeatures(new Float32Array(1500),48000),null);
});
test('feature ring waits for the full window, maintains timestamp, and discards gaps',()=>{
  const f=new FeatureWindows(48000),signal=drumSignal('kick');const out=[];
  f.push(signal.subarray(0,128),5000);f.add({sampleIndex:5000,time:5000/48000,peak:.6});f.flush(h=>out.push(h));assert.equal(out.length,0);
  f.push(signal.subarray(128,2000),5128);f.flush(h=>out.push(h));assert.equal(out.length,1);assert.equal(out[0].sampleIndex,5000);assert.equal(out[0].features.length,8);
  f.add({sampleIndex:7000});f.push(signal.subarray(0,128),9000);assert.equal(f.pending.length,0);
});
test('kit storage validates payloads and tolerates blocked storage',()=>{
  let value=null;const storage={getItem:()=>value,setItem:(_,v)=>{value=v;}};
  const {profile}=trainKit(samples());assert.equal(saveKit(profile,storage),true);assert.ok(validProfile(loadKit(storage)));
  value='{}';assert.equal(loadKit(storage),null);assert.equal(saveKit({},storage),false);
  assert.equal(loadKit({getItem(){throw Error();}}),null);
});

test('new hi-hat band energy is separated from a louder continuing bass tail',()=>{
  const {profile}=trainKit(samples()),rate=48000;
  const body=t0=>Float32Array.from({length:1536},(_,i)=>.65*Math.exp(-(t0+i/rate)/.5)*Math.cos(2*Math.PI*55*(t0+i/rate)));
  const after=body(.125),before=body(.093),older=body(.061),hat=drumSignal('hat',rate,.045,41);
  for(let i=0;i<after.length;i++)after[i]+=hat[i];
  const bands=novelBands(after,before,older,rate);
  assert.deepEqual(classifyHit(extractFeatures(after,rate),profile,false,bands).instruments,['hat']);
  assert.deepEqual(novelBands(body(.125),before,older,rate),[]);
});
test('actual summed source fixtures can show tentative pairs instead of disappearing',()=>{
  const {profile}=trainKit(samples());
  for(const pair of [['kick','hat'],['snare','hat']]) {
    const a=drumSignal(pair[0]),b=drumSignal(pair[1]);
    const f=extractFeatures(a.map((x,i)=>x+b[i]).subarray(0,1536),48000);
    const result=classifyHit(f,profile);
    assert.deepEqual(result.instruments,pair);assert.equal(result.reason,'possible-overlap');
  }
  assert.deepEqual(classifyHit(new Array(8).fill(1),profile).instruments,['unknown']);
});
test('clipping flags do not erase a recognizable event or manufacture a mixed label',()=>{
  const {profile}=trainKit(samples());
  assert.deepEqual(classifyHit(features('snare'),profile,true).instruments,['snare']);
  assert.deepEqual(classifyHit(new Array(8).fill(1),profile,true).instruments,['unknown']);
});

test('actual hard-clipped calibration fixtures remain separable and identify a held-out snare',()=>{
  const f=(id,gain,seed)=>extractFeatures(drumSignal(id,48000,gain,seed).map(x=>Math.max(-1,Math.min(1,x))).subarray(0,1536),48000);
  const examples=Object.fromEntries(INSTRUMENTS.map(id=>[id,Array.from({length:6},(_,i)=>f(id,4+i*.2,13+i*19))]));
  const result=trainKit(examples);assert.equal(result.ok,true);
  assert.deepEqual(classifyHit(f('snare',5,303),result.profile,true).instruments,['snare']);
});

test('kick with a snare-like beater component never creates a second snare label',()=>{
  const {profile}=trainKit(samples());
  const kick=drumSignal('kick'), beater=drumSignal('snare');
  for(const amount of [.5,.8,1]){
    const f=extractFeatures(kick.map((x,i)=>x+amount*beater[i]).subarray(0,1536),48000);
    const result=classifyHit(f,profile);
    assert.ok(result.instruments.length===1 && !result.instruments.includes('snare'));
  }
  assert.deepEqual(classifyHit(features('snare'),profile).instruments,['snare']);
});
