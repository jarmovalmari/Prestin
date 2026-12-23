import { density } from '../model/timing.js?v=0.6.0';
const COLORS = { hat: '#9bdda3', snare: '#edc078', kick: '#86bbef', pad: '#c1ef9a', unknown: '#b8bec3' };
export class TimingView {
  constructor(canvases) {
    this.lanes = Object.entries(canvases).map(([id, canvas]) => ({ id, canvas, ctx: canvas.getContext('2d') }));
    this.observer = new ResizeObserver(() => this.resize());
    for (const { canvas } of this.lanes) this.observer.observe(canvas);
    this.resize();
  }
  resize() {
    for (const lane of this.lanes) {
      const box = lane.canvas.getBoundingClientRect(), scale = Math.min(devicePixelRatio || 1, 2);
      lane.width = box.width; lane.height = box.height;
      lane.canvas.width = Math.round(box.width * scale); lane.canvas.height = Math.round(box.height * scale);
      lane.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
  }
  draw(events, { now, reference, tolerance = 20 }) {
    const range = reference ? Math.min(120, reference.step * 500) : 120;
    for (const { id, ctx, width: w, height: h } of this.lanes) {
      if (!w || !h) continue;
      ctx.clearRect(0, 0, w, h);
      const left = 12, right = w - 12, center = w / 2, base = h - 16;
      const hits = events.filter(e => e.instrument === id).slice(-32);
      if (reference) {
        const x = value => center + Math.max(-range, Math.min(range, value)) / range * (right - left) / 2;
        ctx.fillStyle = '#d9efca0b';
        ctx.fillRect(x(-tolerance), 0, x(tolerance) - x(-tolerance), h);
        ctx.strokeStyle = '#859484'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(center, 0); ctx.lineTo(center, h); ctx.stroke();
        const measured = hits.filter(e => Number.isFinite(e.deviation));
        if (measured.length >= 4) {
          const curve = density(measured.filter(e => e.timingReliable !== false).map(e => e.deviation), range);
          const maximum = Math.max(...curve, .0001);
          ctx.beginPath(); ctx.moveTo(left, base);
          curve.forEach((v, i) => ctx.lineTo(left + i / (curve.length - 1) * (right - left), base - v / maximum * (h - 30)));
          ctx.lineTo(right, base); ctx.closePath();
          ctx.fillStyle = COLORS[id] + '28'; ctx.fill();
        }
        measured.forEach((hit, i) => {
          const newest = i === measured.length - 1;
          ctx.globalAlpha = newest ? 1 : .3 + .4 * (i + 1) / measured.length;
          ctx.fillStyle = COLORS[id];
          const y = base - 4 - (i % 4) * 7;
          ctx.beginPath(); ctx.arc(x(hit.deviation), y, newest ? 5 : 3, 0, Math.PI * 2);
          if (hit.timingReliable === false) { ctx.strokeStyle = COLORS[id]; ctx.lineWidth = 1.5; ctx.stroke(); } else ctx.fill();
          if (newest) { ctx.strokeStyle = '#f3f6ed'; ctx.lineWidth = 1.5; ctx.stroke(); }
          if (Math.abs(hit.deviation) > range) { ctx.fillRect(x(hit.deviation) - 1, base - 40, 2, 12); }
        });
      } else {
        // No reference: show only recent activity, never an early/late judgment.
        ctx.strokeStyle = '#2c3839'; ctx.beginPath(); ctx.moveTo(left, base); ctx.lineTo(right, base); ctx.stroke();
        for (const hit of hits) {
          const age = now - hit.time;
          if (age < 0 || age > 8) continue;
          ctx.globalAlpha = Math.max(.2, 1 - age / 8); ctx.fillStyle = COLORS[id];
          ctx.beginPath(); ctx.arc(right - age / 8 * (right - left), h / 2, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }
}
