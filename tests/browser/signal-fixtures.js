// Deterministic generated test sources; not acoustic drum recordings.
export function drumSignal(kind, rate = 48000, amplitude = .6, seed = 7, duration = .12) {
  const data = new Float32Array(Math.round(rate * duration)); let low = 0;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, n = random(); low += .12 * (n - low);
    const kick = Math.cos(2 * Math.PI * 65 * t) * Math.exp(-t / .03);
    const hat = (n - low) * Math.exp(-t / .012);
    const snare = (.65 * low + .35 * Math.cos(2 * Math.PI * 230 * t)) * Math.exp(-t / .02);
    data[i] = amplitude * ({ kick, hat, snare }[kind] ?? (kick + hat) * .5);
  }
  return data;
}
