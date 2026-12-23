import { median, quantile } from './timing.js?v=0.5.0';
const KEY = 'prestin.latency.v1';
export const DEFAULT_LATENCY = { ms: 71, source: 'preset' };
export function validLatency(value) { return Number.isFinite(value) && value >= 0 && value <= 350; }
export function loadLatency(storage, mode = 'kit') {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage).getItem(mode === 'pad' ? KEY + '.pad' : KEY));
    if (value && validLatency(value.ms) && ['manual', 'measured'].includes(value.source)) return value;
  } catch { /* Storage is optional. */ }
  return { ...DEFAULT_LATENCY };
}
export function saveLatency(value, storage, mode = 'kit') {
  try { (storage ?? globalThis.localStorage).setItem(mode === 'pad' ? KEY + '.pad' : KEY, JSON.stringify(value)); return true; } catch { return false; }
}
// Unequal spacing avoids treating a regular drum pattern as a click response.
// Pair by absolute audio time, never by modulo beat phase.
export class LatencyMeasurement {
  constructor(start) {
    this.times = [0, .83, 1.94, 2.85, 3.92, 4.79, 5.82, 6.79].map(t => start + t);
    this.hits = [];
    this.end = this.times.at(-1) + .5;
  }
  add(hit) { this.hits.push({ time: hit.time, clipped: hit.clipped }); }
  result() {
    const groups = this.times.map(t => this.hits.filter(h => h.time >= t && h.time <= t + .35));
    const matched = groups.filter(g => g.length === 1 && !g[0].clipped);
    const outside = this.hits.filter(h => !this.times.some(t => h.time >= t && h.time <= t + .35));
    if (matched.length < 6 || outside.length > 1 || groups.some(g => g.some(h => h.clipped))) return { ok:false, reason:'Clicks were not clear. Move a headphone closer to the microphone and retry in quiet.' };
    const delays = groups.flatMap((g, i) => g.length === 1 && !g[0].clipped ? [(g[0].time - this.times[i]) * 1000] : []);
    const ms = median(delays), spread = quantile(delays, .9) - quantile(delays, .1);
    if (spread > 8 || delays.some(d => Math.abs(d - ms) > 12)) return { ok:false, reason:'Click delay was inconsistent. Keep the headphones still and retry.' };
    return { ok:true, ms:Math.round(ms), source:'measured', matched:matched.length, spreadMs:Math.round(spread * 10) / 10 };
  }
}
