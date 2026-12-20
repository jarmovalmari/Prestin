export const median = values => quantile(values, .5);
export function quantile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), index = (sorted.length - 1) * p;
  const low = Math.floor(index), high = Math.ceil(index);
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}
export function wrapPhase(value, period) { return ((value + period / 2) % period + period) % period - period / 2; }
export class TimingReference {
  constructor({ bpm = 120, subdivision = 2, epoch = 0, latencyMs = 71 } = {}) {
    if (!Number.isFinite(bpm) || bpm < 40 || bpm > 240 || ![1, 2, 3, 4].includes(subdivision) || !Number.isFinite(epoch)) throw new RangeError('Invalid timing reference');
    if (!Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > 350) throw new RangeError('Invalid latency');
    this.bpm = bpm; this.subdivision = subdivision; this.epoch = epoch;
    this.step = 60 / bpm / subdivision;
    this.latencyMs = latencyMs;
  }
  deviation(time) {
    if (!Number.isFinite(time) || time - this.latencyMs / 1000 < this.epoch - this.step / 2) return null;
    return wrapPhase(time - this.epoch - this.latencyMs / 1000, this.step) * 1000;
  }
}
export function laneStats(events, tolerance) {
  const values = events.filter(e => Number.isFinite(e.deviation) && e.timingReliable !== false).map(e => e.deviation);
  if (!values.length) return null;
  return { count: values.length, median: median(values), spread: quantile(values, .9) - quantile(values, .1),
    within: values.filter(v => Math.abs(v) <= tolerance).length };
}
// Kernel density is a visualization of actual observations, not a fitted normal model.
export function density(values, range, bins = 61) {
  if (!values.length) return new Array(bins).fill(0);
  const bandwidth = Math.max(4, range / 18);
  return Array.from({ length: bins }, (_, i) => {
    const x = -range + 2 * range * i / (bins - 1);
    return values.reduce((s, v) => s + Math.exp(-.5 * ((x - v) / bandwidth) ** 2), 0) / values.length;
  });
}
