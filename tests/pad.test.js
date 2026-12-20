import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clickSimilarity, isSpeakerClick } from '../docs/dsp/click-filter.js';
import { OnsetDetector } from '../docs/dsp/onset-detector.js';
const sr=48000;
export function click(rate=sr,frequency=1400) { return Float32Array.from({length:Math.round(rate*.032)},(_,i)=>{const t=i/rate;return t<.025 ? .08*Math.min(1,t/.001)*Math.exp(-Math.max(0,t-.001)/.0032)*Math.sin(2*Math.PI*frequency*t):0;}); }
test('speaker click filter recognizes both metronome tones and preserves broadband pad attacks',()=>{
  for(const frequency of [1000,1400]){
    const tone=click(sr,frequency);assert.ok(clickSimilarity(tone,sr)>.88);
    let seed=13;const pad=Float32Array.from(tone,(v,i)=>{seed=(1664525*seed+1013904223)>>>0;return v+.25*(seed/2147483648-1)*Math.exp(-i/sr/.008);});
    assert.ok(clickSimilarity(pad,sr)<.88);
    assert.equal(isSpeakerClick({time:1.04,clickSimilarity:clickSimilarity(tone,sr)},{epoch:1,step:.5}),true);
  }
  assert.equal(isSpeakerClick({time:1.04,clickSimilarity:.1},{epoch:1,step:.5}),false);
  assert.equal(isSpeakerClick({time:.9,clickSimilarity:1},{epoch:1,step:.5}),false);
});
test('quiet hi-hat attacks remain detectable over a ringing bass body',()=>{
  const data=new Float32Array(sr*2);let seed=17;
  for(let i=sr*.2;i<data.length;i++){const t=i/sr-.2;data[i]+=.65*Math.cos(2*Math.PI*55*t)*Math.exp(-t/.5);}
  const times=[.325,.45,.575,.7,.825,.95];
  for(const time of times)for(let i=0;i<sr*.06;i++){seed=(1664525*seed+1013904223)>>>0;data[Math.round(time*sr)+i]+=.045*(seed/2147483648-1)*Math.exp(-i/sr/.009);}
  const hits=[];new OnsetDetector(sr).process(data,h=>hits.push(h));
  for(const time of times)assert.ok(hits.some(h=>Math.abs(h.time-time)<.008),`Missed hat at ${time}: ${hits.map(h=>h.time)}`);
});
