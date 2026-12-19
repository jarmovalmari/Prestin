import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Metronome} from '../docs/audio/metronome.js';
import {TimingReference} from '../docs/model/timing.js';
function context(){const starts=[],stops=[];return {currentTime:0,destination:{},starts,stops,
 createOscillator(){return {frequency:{value:0},connect(){},disconnect(){},start(t){starts.push(t);},stop(t){stops.push(t);}};},
 createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}};}
test('metronome schedules on the audio clock and cancels future sounds on stop',()=>{
 const ctx=context(),m=new Metronome(ctx);m.start(new TimingReference({epoch:.1,bpm:120,subdivision:2}));
 try{assert.deepEqual(ctx.starts,[.1]);ctx.currentTime=.24;m.tick();assert.deepEqual(ctx.starts,[.1,.35]);m.stop();assert.equal(m.nodes.size,0);assert.equal(m.timer,null);}finally{m.stop();}
});
test('scheduler stalls do not produce a burst of overdue clicks',()=>{
 const ctx=context();let gaps=0;const m=new Metronome(ctx,()=>gaps++);m.start(new TimingReference({epoch:.1}));
 try{ctx.currentTime=2;m.tick();assert.equal(gaps,1);assert.equal(ctx.starts.length,1);assert.equal(m.timer,null);}finally{m.stop();}
});
