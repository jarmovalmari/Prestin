import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spectrum,trainSpectra,matchSpectra} from '../docs/dsp/overlap.js';
import {drumSignal} from './browser/signal-fixtures.js';
const ids=['kick','snare','hat'];
for(const rate of [44100,48000]){
  const render=(parts,seed,delay=0)=>{
    const data=new Float32Array(Math.round(rate*.032));
    for(const id of parts){
      const samples=drumSignal(id,rate,.28,seed+ids.indexOf(id)*41);
      const start=id===parts[0]?0:Math.round(delay*rate);
      for(let i=start;i<data.length;i++)data[i]+=samples[i-start];
    }
    return data;
  };
  const model=trainSpectra(Object.fromEntries(ids.map(id=>[id,Array.from({length:6},(_,i)=>spectrum(render([id],i*19+9),rate))])));
  for(let mask=1;mask<8;mask++){
    const parts=ids.filter((_,i)=>mask&(1<<i));
    test(parts.join('+')+' at '+rate,()=>{
      for(const seed of [31,73,137,311])for(const delay of [0,.002]){
        const data=render(parts,seed,delay);
        const result=matchSpectra(spectrum(data,rate),model);
        assert.deepEqual(result,parts,seed+' delay '+delay+' got '+result);
      }
    });
  }
}
test('isolated kicks with different pitches and sharp beater clicks do not add snare',()=>{
  const rate=48000;
  const kick=(hz,attack)=>Float32Array.from({length:1536},(_,i)=>{
    const t=i/rate;
    return .45*Math.cos(2*Math.PI*hz*t)*Math.exp(-t/.065)+attack*Math.cos(2*Math.PI*2400*t)*Math.exp(-t/.002);
  });
  const groups=Object.fromEntries(ids.map(id=>[id,Array.from({length:6},(_,i)=>
    spectrum(id==='kick'?kick(58+i,.1+i*.04):drumSignal(id,rate,.4,19*i+7).subarray(0,1536),rate))]));
  const model=trainSpectra(groups);
  for(const hz of [54,58,62,66,70])for(const attack of [.04,.2,.48]){
    const result=matchSpectra(spectrum(kick(hz,attack),rate),model);
    assert.deepEqual(result,['kick']);
  }
});
