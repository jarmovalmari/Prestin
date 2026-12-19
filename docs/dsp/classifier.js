export const INSTRUMENTS = ['kick', 'snare', 'hat'];
const WEIGHTS = [2, 2, 2, 2, 1, 1, 1, 1];
export const validFeatures = f => Array.isArray(f) && f.length === 8 && f.every(x => Number.isFinite(x) && x >= 0 && x <= 1);
export function distance(a, b) {
  return Math.sqrt(a.reduce((sum, v, i) => sum + WEIGHTS[i] * (v - b[i]) ** 2, 0) / 12);
}
export function validProfile(profile) {
  return profile?.version === 1 && INSTRUMENTS.every(id => validFeatures(profile.classes?.[id]?.center) &&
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
