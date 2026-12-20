// Match the metronome's short decaying tone, allowing phase and small onset offsets.
// A coincident broadband pad attack leaves residual energy and is kept.
export function clickSimilarity(samples, sampleRate) {
  const stride = Math.max(1, Math.floor(sampleRate / 12000));
  let energy = 0;
  for (let i=0;i<samples.length;i+=stride) energy += samples[i]*samples[i];
  if (energy < 1e-10) return 0;
  let best = 0;
  for (const frequency of [1000, 1400]) for (const decay of [.0032, .005, .008]) for (const shift of [-.002, -.001, 0, .0005, .001, .0015, .002]) {
    let xs=0, xc=0, ss=0, cc=0, sc=0;
    for (let i=0;i<samples.length;i+=stride) {
      const t=i/sampleRate-shift;
      if(t<0)continue;
      const envelope=Math.min(1,t/.001)*Math.exp(-Math.max(0,t-.001)/decay), phase=2*Math.PI*frequency*t;
      const s=envelope*Math.sin(phase), c=envelope*Math.cos(phase);
      xs+=samples[i]*s;xc+=samples[i]*c;ss+=s*s;cc+=c*c;sc+=s*c;
    }
    const determinant=ss*cc-sc*sc;
    if(determinant>1e-12)best=Math.max(best,(xs*xs*cc+xc*xc*ss-2*xs*xc*sc)/determinant/energy);
  }
  return Math.min(1,best);
}
export function isSpeakerClick(hit, reference) {
  if (!reference || !Number.isFinite(hit.clickSimilarity) || hit.clickSimilarity < .88) return false;
  // Use scheduled phase without the drummer's latency correction. Speaker and
  // wired-headphone routes can have different delays; admit only a causal window.
  const phase=((hit.time-reference.epoch)%reference.step+reference.step)%reference.step;
  return hit.time >= reference.epoch && phase <= Math.min(.18,reference.step*.8);
}
