import { spectrum } from './overlap.js?v=0.5.0';
import { clickSimilarity } from './click-filter.js?v=0.5.0';
// A short, gain-normalized timbre/shape fingerprint. No audio leaves the worklet.
export function extractFeatures(samples, sampleRate) {
  const coefficients = [180, 900, 3500].map(hz => 1 - Math.exp(-2 * Math.PI * hz / sampleRate));
  const lows = [0, 0, 0], bands = [0, 0, 0, 0];
  let energy = 0, early = 0, late = 0, peak = 0, crossings = 0, previous = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    for (let j = 0; j < 3; j++) lows[j] += coefficients[j] * (x - lows[j]);
    const values = [lows[0], lows[1] - lows[0], lows[2] - lows[1], x - lows[2]];
    for (let j = 0; j < 4; j++) bands[j] += values[j] ** 2;
    const e = x * x; energy += e; peak = Math.max(peak, Math.abs(x));
    if (i < samples.length / 3) early += e;
    if (i >= samples.length * 2 / 3) late += e;
    if (x * previous < 0) crossings++;
    previous = x;
  }
  if (energy < 1e-10) return null;
  const sum = bands.reduce((a, b) => a + b, 0) || 1;
  return [...bands.map(e => e / sum), crossings / samples.length,
    Math.min(1, peak / Math.sqrt(energy / samples.length) / 10), early / energy, late / energy];
}

function bandEnergy(samples, sampleRate) {
  const coefficients = [180,900,3500].map(hz=>1-Math.exp(-2*Math.PI*hz/sampleRate));
  const lows=[samples[0] || 0,samples[0] || 0,samples[0] || 0],bands=[0,0,0,0];
  for(const x of samples) {
    for(let j=0;j<3;j++)lows[j]+=coefficients[j]*(x-lows[j]);
    const values=[lows[0],lows[1]-lows[0],lows[2]-lows[1],x-lows[2]];
    for(let j=0;j<4;j++)bands[j]+=values[j]*values[j];
  }
  return bands;
}
export function novelBands(samples, before, older, sampleRate) {
  const current=bandEnergy(samples,sampleRate), a=bandEnergy(before,sampleRate), b=bandEnergy(older,sampleRate);
  // Treble can fall quickly after an accent. Use the most recent window
  // for it so an older accent cannot erase a fresh, quieter hat.
  const background=a.map((v,i)=>i===3 ? v : Math.max(v,b[i]));
  const sum=current.reduce((s,v)=>s+v,0);
  if(background.reduce((s,v)=>s+v,0)<sum*.15)return undefined;
  const novel=current.map((v,i)=>v>background[i]*1.25 ? v-background[i] : 0);
  const total=novel.reduce((s,v)=>s+v,0);
  return total>1e-10 ? novel.map(v=>v/total) : [];
}

export class FeatureWindows {
  constructor(sampleRate, padMode = false) {
    this.padMode = padMode;
    this.sampleRate = sampleRate;
    this.length = Math.round(sampleRate * .032);
    this.ring = new Float32Array(Math.round(sampleRate * .12));
    this.reset();
  }
  reset() { this.start = null; this.end = null; this.pending = []; }
  push(input, frame) {
    if (this.end !== null && this.end !== frame) this.reset();
    if (this.start === null) this.start = frame;
    for (let i = 0; i < input.length; i++) this.ring[(frame + i) % this.ring.length] = input[i];
    this.end = frame + input.length;
    this.start = Math.max(this.start, this.end - this.ring.length);
  }
  add(hit) {
    if (this.padMode && hit.sampleIndex >= this.start && hit.sampleIndex + Math.round(this.sampleRate*.01) <= this.end) {
      const early = new Float32Array(Math.round(this.sampleRate*.01));
      for(let i=0;i<early.length;i++) early[i]=this.ring[(hit.sampleIndex+i)%this.ring.length];
      if(clickSimilarity(early,this.sampleRate)>.88) return false;
    }
    this.pending.push(hit); return true;
  }
  flush(emit) {
    while (this.pending.length && this.pending[0].sampleIndex + this.length <= this.end) {
      const hit = this.pending.shift();
      if (hit.sampleIndex < this.start) continue;
      const samples = new Float32Array(this.length);
      for (let i = 0; i < samples.length; i++) samples[i] = this.ring[(hit.sampleIndex + i) % this.ring.length];
      let attackBands;
      if (!this.padMode && hit.sampleIndex - 2*this.length >= this.start) {
        const before = new Float32Array(this.length), older = new Float32Array(this.length);
        for(let i=0;i<this.length;i++) {
          before[i]=this.ring[(hit.sampleIndex-this.length+i)%this.ring.length];
          older[i]=this.ring[(hit.sampleIndex-2*this.length+i)%this.ring.length];
        }
        attackBands=novelBands(samples,before,older,this.sampleRate);
      }
      emit({ ...hit, attackBands, spectrum: this.padMode ? undefined : spectrum(samples, this.sampleRate), clipped: hit.clipped || samples.some(x => Math.abs(x) >= .985), features: extractFeatures(samples, this.sampleRate),
        clickSimilarity: this.padMode ? clickSimilarity(samples, this.sampleRate) : undefined });
    }
  }
}
