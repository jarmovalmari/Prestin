import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AudioCapture, microphoneError } from '../docs/audio/capture.js';
function install(getUserMedia, options={}) {
  const contexts=[],nodes=[];
  class Context {
    constructor(){this.state='suspended';this.currentTime=1;this.sampleRate=48000;this.baseLatency=.01;this.destination={};this.audioWorklet={addModule:async()=>{if(options.moduleError)throw Error('Module failed');}};contexts.push(this);}
    async resume(){this.state='running';} async close(){this.state='closed';}
    createMediaStreamSource(){return {connect(){},disconnect(){}};}
  }
  class Node {constructor(){this.port={postMessage(){},close(){this.closed=true;}};nodes.push(this);}connect(){}disconnect(){this.disconnected=true;}}
  const originals=new Map();
  for(const [name,value] of Object.entries({isSecureContext:true,AudioContext:Context,AudioWorkletNode:Node,navigator:{mediaDevices:{getUserMedia,getSupportedConstraints:()=>({echoCancellation:true,noiseSuppression:true,autoGainControl:true})}}})) {
    originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{value,configurable:true});
  }
  return {contexts,nodes,restore(){for(const [name,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}}};
}
function stream(){const track={readyState:'live',muted:false,stop(){this.readyState='ended';},getSettings:()=>({sampleRate:44100,autoGainControl:false,deviceId:'must-not-export'})};return {track,getTracks:()=>[track],getAudioTracks:()=>[track]};}
test('capture requests raw input, reports actual rates and releases resources',async()=>{
  const source=stream();let constraints;const mock=install(async value=>{constraints=value;return source;});
  try {const capture=new AudioCapture(()=>{},()=>{});const settings=await capture.start(55);
    assert.equal(settings.sampleRate,48000);assert.equal(settings.inputSampleRate,44100);assert.equal(settings.deviceId,undefined);
    assert.deepEqual(constraints.audio.autoGainControl,{ideal:false});assert.equal(constraints.video,false);
    await capture.stop();assert.equal(source.track.readyState,'ended');assert.equal(mock.contexts[0].state,'closed');assert.equal(mock.nodes[0].port.closed,true);
  }finally{mock.restore();}
});
test('cancelled permission request releases late microphone stream',async()=>{
  let grant;const source=stream();const mock=install(()=>new Promise(resolve=>{grant=resolve;}));
  try {const capture=new AudioCapture(()=>{},()=>{});const result=capture.start(55);const rejected=assert.rejects(result,{name:'AbortError'});
    await capture.stop();grant(source);await rejected;assert.equal(source.track.readyState,'ended');assert.equal(capture.context,null);
  }finally{mock.restore();}
});
test('failed worklet loading and denied permission close the context',async()=>{
  const source=stream();const mock=install(async()=>source,{moduleError:true});
  try{const capture=new AudioCapture(()=>{},()=>{});await assert.rejects(capture.start(55),/Module failed/);assert.equal(source.track.readyState,'ended');assert.equal(mock.contexts[0].state,'closed');}finally{mock.restore();}
  const denied=install(async()=>{throw new DOMException('Denied','NotAllowedError');});
  try{const capture=new AudioCapture(()=>{},()=>{});await assert.rejects(capture.start(55),{name:'NotAllowedError'});assert.equal(denied.contexts[0].state,'closed');}finally{denied.restore();}
});
test('a stale start cannot stop a later successful capture',async()=>{
  let grant,requests=0;const late=stream(),current=stream();const mock=install(()=>++requests===1?new Promise(resolve=>{grant=resolve;}):Promise.resolve(current));
  try{const capture=new AudioCapture(()=>{},()=>{});const pending=capture.start(55);const rejected=assert.rejects(pending,{name:'AbortError'});
    await capture.stop();await capture.start(55);grant(late);await rejected;
    assert.equal(late.track.readyState,'ended');assert.equal(current.track.readyState,'live');assert.equal(capture.context.state,'running');await capture.stop();
  }finally{mock.restore();}
});
test('permission errors give a recovery action',()=>{assert.match(microphoneError({name:'NotAllowedError'}),/allow Microphone/);assert.match(microphoneError({name:'NotReadableError'}),/Close other/);});
test('initially muted tracks can warm up and transient mute is recoverable',async()=>{
  const source=stream();source.track.muted=true;const messages=[],interruptions=[];const mock=install(async()=>source);
  try {const capture=new AudioCapture(m=>messages.push(m),m=>interruptions.push(m));await capture.start(55);
    source.track.onmute();source.track.onunmute();assert.deepEqual(messages.map(m=>m.type),['input-muted','input-resumed']);assert.equal(interruptions.length,0);await capture.stop();
  }finally{mock.restore();}
});

test('pad mode requests echo cancellation without enabling gain control',async()=>{
  const source=stream();let constraints;const mock=install(async value=>{constraints=value;return source;});
  try {const capture=new AudioCapture(()=>{},()=>{});await capture.start(55,'pad');
    assert.deepEqual(constraints.audio.echoCancellation,{ideal:true});assert.deepEqual(constraints.audio.autoGainControl,{ideal:false});await capture.stop();
  }finally{mock.restore();}
});
test('click-off mixing precedes the mic request and restores the session on toggle, stop and denial', async()=>{
  const session={type:'auto'};
  let deny=false;
  const mock=install(async()=>{assert.equal(session.type,'ambient');if(deny)throw new DOMException('Denied','NotAllowedError');return stream();});
  navigator.audioSession=session;
  try {
    const capture=new AudioCapture(()=>{},()=>{});
    await capture.start(55,'kit',true);
    capture.setMusicMix(false);assert.equal(session.type,'auto');
    capture.setMusicMix(true);await capture.stop();assert.equal(session.type,'auto');
    deny=true;await assert.rejects(capture.start(55,'kit',true),{name:'NotAllowedError'});
    assert.equal(session.type,'auto');
  }finally{mock.restore();}
});
