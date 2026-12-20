import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnsetDetector, amplitudeToDb, relativeIntensity } from '../docs/dsp/onset-detector.js';

function noise(seed = 7) { return () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 2147483648 - 1; }; }
function render(rate, duration, strikes = [], background = 0) {
  const data = new Float32Array(Math.round(rate * duration)); const random = noise();
  for (let i=0; i<data.length; i++) data[i] = random() * background;
  for (const { time, amplitude = 0.6, decay = 0.025, frequency = 140, kind = 'tone' } of strikes) {
    const offset = Math.round(time * rate);
    for (let i=0; i<Math.min(rate * decay * 12, data.length-offset); i++) {
      const carrier = kind === 'noise' ? random() : Math.cos(2 * Math.PI * frequency * i / rate);
      data[offset+i] += amplitude * Math.exp(-i / rate / decay) * carrier;
    }
  }
  return data;
}
function detect(data, rate = 48000, sensitivity = 55, chunk = 128) {
  const detector = new OnsetDetector(rate, sensitivity), hits = [];
  for (let i=0; i<data.length; i+=chunk) detector.process(data.subarray(i,i+chunk), hit => hits.push(hit));
  return { hits, detector };
}
for (const rate of [44100,48000]) {
  test(`isolated low/mid/high transients at ${rate} Hz have no missing or extra hits`, () => {
    const strikes = [{time:.2,frequency:65},{time:.6,frequency:180},{time:1,kind:'noise',decay:.01}];
    const {hits} = detect(render(rate,1.4,strikes),rate);
    assert.equal(hits.length,strikes.length);
    hits.forEach((hit,i) => assert.ok(Math.abs(hit.time-strikes[i].time)<.005, `${hit.time} versus ${strikes[i].time}`));
  });
  test(`timestamps independent of host chunk size at ${rate} Hz`, () => {
    const data=render(rate,1,[{time:.2031},{time:.5773}]);
    assert.deepEqual(detect(data,rate,55,128).hits,detect(data,rate,55,317).hits);
  });
}
test('silence, DC offset, quiet background and non-finite samples do not repeatedly trigger', () => {
  assert.equal(detect(new Float32Array(96000)).hits.length,0);
  assert.equal(detect(render(48000,2,[],.0008)).hits.length,0);
  const dc=detect(new Float32Array(96000).fill(.1)).hits;
  assert.ok(dc.length<=1);
  const bad=new Float32Array(1000).fill(NaN);
  assert.equal(detect(bad).hits.length,0);
});
test('a decaying tonal resonance is one hit', () => {
  const {hits}=detect(render(48000,2,[{time:.2,decay:.35,frequency:100}]));
  assert.equal(hits.length,1);
});
test('a sustained cymbal-like noise decay does not repeatedly trigger', () => {
  const {hits}=detect(render(48000,3,[{time:.2,decay:.5,kind:'noise'}]));
  assert.equal(hits.length,1);
});
test('separate strikes at 80 ms spacing resolve', () => {
  const strikes=Array.from({length:10},(_,i)=>({time:.2+i*.08,decay:.008,kind:'noise'}));
  assert.equal(detect(render(48000,1.2,strikes)).hits.length,10);
});
test('refractory interval suppresses a close reflection', () => {
  const {hits}=detect(render(48000,1,[{time:.2,decay:.008},{time:.225,amplitude:.3,decay:.008}]));
  assert.equal(hits.length,1);
});
test('simultaneous sources produce a single unclassified event', () => {
  const {hits}=detect(render(48000,1,[{time:.2,frequency:60},{time:.2,kind:'noise'}]));
  assert.equal(hits.length,1);
  assert.equal(hits[0].instrument,undefined);
});
test('higher sensitivity reveals a quiet strike', () => {
  const data=render(48000,1,[{time:.2,amplitude:.008,kind:'noise'}]);
  assert.equal(detect(data,48000,0).hits.length,0);
  assert.equal(detect(data,48000,100).hits.length,1);
});
test('peak capture is monotonic for otherwise identical strikes', () => {
  const {hits}=detect(render(48000,2,[.1,.3,.7].map((amplitude,i)=>({time:.2+i*.5,amplitude}))));
  assert.equal(hits.length,3);
  assert.ok(hits[0].peak<hits[1].peak && hits[1].peak<hits[2].peak);
});
test('near-full-scale monitoring catches either polarity and resets', () => {
  const {detector,hits}=detect(Float32Array.from([...new Float32Array(4800),1,-1,1,-1,...new Float32Array(4800)]));
  const levels=detector.takeLevels();
  assert.equal(levels.clippedSamples,4); assert.equal(levels.peak,1);
  assert.equal(hits.length,1); assert.equal(hits[0].clipped,true);
  assert.equal(detector.takeLevels().samples,0);
});
test('intensity uses a bounded fixed dBFS mapping', () => {
  assert.equal(amplitudeToDb(1),0); assert.equal(amplitudeToDb(0),-100);
  assert.equal(relativeIntensity(1),100); assert.equal(relativeIntensity(0),0);
  assert.ok(relativeIntensity(.1)>relativeIntensity(.01));
});
test('sensitivity clamps finite inputs and ignores invalid updates', () => {
  const d=new OnsetDetector(48000); d.setSensitivity(999); assert.equal(d.sensitivity,100);
  d.setSensitivity(NaN); assert.equal(d.sensitivity,100);
  assert.throws(()=>new OnsetDetector(0),RangeError);
});

for (const rate of [44100, 48000]) {
  test(`low bass beating and deep waveform troughs do not retrigger at ${rate} Hz`, () => {
    for (const frequency of [25, 30, 40, 50, 60]) for (const beat of [5, 9, 13]) {
      const data = new Float32Array(rate * 3);
      for (let i = Math.round(.2 * rate); i < data.length; i++) {
        const t = (i - Math.round(.2 * rate)) / rate;
        data[i] = .6 * Math.exp(-t / .4) * Math.cos(2 * Math.PI * frequency * t) * (.6 + .4 * Math.cos(2 * Math.PI * beat * t));
      }
      const { hits } = detect(data, rate);
      assert.equal(hits.length, 1, `${frequency} Hz, ${beat} Hz beating: ${hits.map(h => h.time)}`);
      assert.ok(Math.abs(hits[0].time - .2) < .005);
    }
  });
  test(`real bass double strokes over ringing remain distinct at ${rate} Hz`, () => {
    for (const spacing of [.08, .12, .2]) {
      const strikes = [{time:.2,frequency:55,decay:.12,amplitude:.35}, {time:.2+spacing,frequency:55,decay:.12,amplitude:.5}];
      const data = render(rate,1.5,strikes);
      // A beater attack plus a resonant body, rather than two phase-cancelling sine waves.
      const random = noise(31);
      for (const strike of strikes) for (let i=0; i<rate*.025; i++) {
        data[Math.round(strike.time*rate)+i] += .35 * random() * Math.exp(-i/rate/.004);
      }
      const { hits } = detect(data,rate);
      assert.equal(hits.length,2, `${spacing}: ${hits.map(h => h.time)}`);
      hits.forEach((h,i) => assert.ok(Math.abs(h.time-strikes[i].time)<.006));
    }
  });
}
