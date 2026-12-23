import { matchSpectra, validSpectra } from './overlap.js?v=0.5.0';
export const INSTRUMENTS = ['kick', 'snare', 'hat'];
const WEIGHTS = [2, 2, 2, 2, 1, 1, 1, 1];
export const validFeatures = f => Array.isArray(f) && f.length === 8 && f.every(x => Number.isFinite(x) && x >= 0 && x <= 1);
export function distance(a, b) {
  return Math.sqrt(a.reduce((sum, v, i) => sum + WEIGHTS[i] * (v - b[i]) ** 2, 0) / 12);
}
export function validProfile(profile) {
  return profile?.version === 1 && (!profile.spectra || validSpectra(profile.spectra)) && INSTRUMENTS.every(id => validFeatures(profile.classes?.[id]?.center) &&
    Number.isFinite(profile.classes[id].radius) && profile.classes[id].radius >= .045 && profile.classes[id].radius <= .16);
}
export function classify(features, profile, clipped = false) {
  const unknown = reason => ({ instrument: 'unknown', reason });
  if (clipped) return unknown('clipped');
  if (!validProfile(profile) || !validFeatures(features)) return unknown('uncalibrated');
  const scores = INSTRUMENTS.map(id => ({ id, d: distance(features, profile.classes[id].center) })).sort((a, b) => a.d - b.d);
  const [best, second] = scores;
  if (best.d > profile.classes[best.id].radius) return unknown('outside-profile');
  if (second.d - best.d < .025 || best.d > second.d * .72) return unknown('ambiguous');
  // Reject clear mixtures of two templates. This is conservative, not source separation.
  for (const other of INSTRUMENTS.filter(id => id !== best.id)) {
    for (const weight of [.25, .5, .75]) {
      const mix = profile.classes[best.id].center.map((v, i) => v * weight + profile.classes[other].center[i] * (1 - weight));
      if (best.d > .035 && distance(features, mix) < best.d * .65) return unknown('possible-overlap');
    }
  }
  return { instrument: best.id, reason: 'template-match' }; // No probability/confidence percentage is implied.
}
export function trainKit(examples) {
  if (!INSTRUMENTS.every(id => examples[id]?.length >= 6 && examples[id].every(validFeatures))) return { ok: false, matched: 0, total: 6 };
  const profile = { version: 1, createdAt: new Date().toISOString(), classes: {} };
  for (const id of INSTRUMENTS) {
    const training = examples[id].slice(0, 4);
    const center = training[0].map((_, i) => training.reduce((s, f) => s + f[i], 0) / training.length);
    const radius = Math.max(.045, Math.min(.16, Math.max(...training.map(f => distance(f, center))) * 2 + .025));
    profile.classes[id] = { center, radius };
  }
  let matched = 0;
  for (const id of INSTRUMENTS) for (const f of examples[id].slice(4, 6)) if (classify(f, profile).instrument === id) matched++;
  return { ok: matched === 6, matched, total: 6, profile };
}

// Tentative two-source matching in normalized band energy. Kept separate from
// the strict single-hit classifier used to validate an isolated kit profile.
export function classifyHit(features, profile, clipped = false, attackBands, spectrum) {
  const single = classify(features, profile, false);
  const fallback = single.instrument !== 'unknown' ? { instruments:[single.instrument], reason:clipped ? 'clipped-template-match' : single.reason } : { instruments:['unknown'], reason:single.reason };
  if (clipped || !validProfile(profile) || !validFeatures(features)) return fallback;
  if (Array.isArray(attackBands) && attackBands.length === 4) {
    const scores=INSTRUMENTS.map(id=>({id,d:Math.sqrt(attackBands.reduce((sum,v,i)=>sum+(v-profile.classes[id].center[i])**2,0))})).sort((a,b)=>a.d-b.d);
    if(scores[0].d<.3 && scores[1].d-scores[0].d>.08) return {instruments:[scores[0].id],reason:'new-band-attack'};
    return {instruments:['unknown'],reason:'masked-attack'};
  }
  if (profile.spectra) {
    const instruments = matchSpectra(spectrum, profile.spectra);
    if (!instruments) return fallback;
    return { instruments, reason: instruments.length > 1 ? 'possible-overlap' : 'spectral-match' };
  }
  // Older profiles only contain four broad bands.
  if (single.instrument === 'hat') return fallback;
  const bandDistance = (a,b) => Math.sqrt(a.slice(0,4).reduce((sum,v,i)=>sum+(v-b[i])**2,0));
  const alone = Math.min(...INSTRUMENTS.map(id=>bandDistance(features,profile.classes[id].center)));
  const fits=[];
  for(let a=0;a<INSTRUMENTS.length;a++)for(let b=a+1;b<INSTRUMENTS.length;b++) {
    const first=INSTRUMENTS[a],second=INSTRUMENTS[b];
    const x=profile.classes[first].center,y=profile.classes[second].center;
    if(bandDistance(x,y)<.2)continue;
    for(let n=1;n<20;n++) {
      const weight=n/20,mix=x.map((v,i)=>weight*v+(1-weight)*y[i]);
      fits.push({d:bandDistance(features,mix),instruments:[first,second]});
    }
  }
  fits.sort((a,b)=>a.d-b.d);
  const best=fits[0], alternative=fits.find(f=>f.instruments.join()!==best?.instruments.join());
  // A kick's beater and body can mimic a kick/snare blend. A single
  // window cannot establish two independent drum attacks.
  if (best && !best.instruments.includes('hat')) return fallback;
  if(best && best.d<.035 && best.d<alone*.5 && (!alternative || alternative.d-best.d>.015)) return {instruments:best.instruments,reason:'possible-overlap'};
  return fallback;
}
