import { wrapPhase } from './timing.js?v=0.6.0';

// Estimate the repeating subdivision, not the song's downbeat. Prefer common
// quarter-note rates when the same pattern also fits half or double time.
export function estimatePulse(times, subdivision) {
  if (times.length < 8 || times.at(-1)-times[0] < 1.6) return null;
  const candidates=[];
  for(let bpm=60;bpm<=180;bpm+=.5) {
    const step=60/bpm/subdivision;
    const origin=times.at(-1);
    let x=0,y=0;
    for(const t of times) {
      const angle=2*Math.PI*(t-origin)/step;
      x+=Math.cos(angle); y+=Math.sin(angle);
    }
    const coherence=Math.hypot(x,y)/times.length;
    if(coherence<.76)continue;
    const epoch=origin+Math.atan2(y,x)*step/(2*Math.PI);
    const limit=Math.min(.042,step*.2);
    const aligned=times.filter(t=>Math.abs(wrapPhase(t-epoch,step))<=limit);
    if(aligned.length<times.length*.8 || aligned.length<7)continue;
    const slots=new Set(aligned.map(t=>Math.round((t-epoch)/step)));
    if(slots.size < aligned.length*.9)continue;
    const score=coherence + .15*aligned.length/times.length -
      .035*Math.abs(Math.log2(bpm/110));
    candidates.push({bpm,step,epoch,score});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const best=candidates[0];
  if(!best)return null;
  // Withhold judgments if a competing, unrelated pulse is equally plausible.
  if(candidates.some(c=>best.score-c.score<.02 &&
    Math.abs(Math.log2(c.bpm/best.bpm)-Math.round(Math.log2(c.bpm/best.bpm)))>.06))return null;
  return best;
}

export class PulseTracker {
  constructor(subdivision) {
    this.subdivision=subdivision;
    this.hits=[];
    this.reference=null;
  }
  expire(now) {
    if(!this.hits.length)return;
    const last=this.hits.at(-1).time;
    if(now-last>1.8 || now<last) {
      this.hits=[]; this.reference=null;
    }
  }
  add(time,instruments,clipped) {
    this.expire(time);
    if(clipped || !Number.isFinite(time))return this.reference;
    if(this.hits.length && time-this.hits.at(-1).time<.055)return this.reference;
    // Count simultaneous attacks once. Keep the snare out of the reference
    // when the rest of the kit can establish the pulse independently.
    const anchor=instruments.includes('hat') || instruments.includes('kick');
    this.hits=this.hits.filter(h=>time-h.time<=10).slice(-31);
    this.hits.push({time,anchor});
    const anchors=this.hits.filter(h=>h.anchor);
    const independent=anchors.length>=8 && time-anchors.at(-1).time<1.8;
    const sample=independent ? anchors : this.hits;
    const fit=estimatePulse(sample.map(h=>h.time),this.subdivision);
    if(!fit) return this.reference=null;
    const {bpm,epoch,step}=fit;
    return this.reference={auto:true,bpm,epoch,step,subdivision:this.subdivision,
      source:independent?'kick/hat':'playing',
      deviation:t=>wrapPhase(t-epoch,step)*1000};
  }
}
