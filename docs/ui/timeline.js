import { relativeIntensity } from '../dsp/onset-detector.js';
export class Timeline {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }
  resize() {
    const box = this.canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio || 1, 2);
    this.width = box.width;
    this.height = box.height;
    this.canvas.width = Math.round(box.width * scale);
    this.canvas.height = Math.round(box.height * scale);
    this.context.setTransform(scale, 0, 0, scale, 0, 0);
  }
  draw(events, now, running) {
    const ctx = this.context, w = this.width, h = this.height;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const left = 20, right = w - 24, top = 28, base = h - 36;
    const span = 8, pixelsPerSecond = (right - left) / span;
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#283334';
    for (let i = 0; i < 4; i++) {
      const y = top + (base - top) * i / 3;
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    }
    // Seconds of elapsed audio, deliberately not a musical beat grid.
    ctx.font = '12px system-ui';
    ctx.textAlign = 'center';
    for (let t = Math.ceil(now - span); t <= now; t++) {
      if (t < 0) continue;
      const x = right - (now - t) * pixelsPerSecond;
      ctx.strokeStyle = '#1e282a';
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, base); ctx.stroke();
      ctx.fillStyle = '#8c999b';
      ctx.fillText(`${t}s`, x, h - 13);
    }
    for (const event of events) {
      const x = right - (now - event.time) * pixelsPerSecond;
      if (x < left || x > right) continue;
      const size = Math.max(5, (base - top - 8) * relativeIntensity(event.peak) / 100);
      ctx.fillStyle = event.clipped ? '#ffae75' : '#c1ef9a';
      ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, 1 - (now - event.time) / span);
      ctx.fillRect(x - 2, base - size, 4, size);
      ctx.beginPath(); ctx.arc(x, base - size, 3.5, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = running ? '#c1ef9a' : '#647170';
    ctx.beginPath(); ctx.moveTo(right, top - 8); ctx.lineTo(right, base + 3); ctx.stroke();
    ctx.fillStyle = running ? '#c1ef9a' : '#8c999b';
    ctx.textAlign = 'right'; ctx.fillText('NOW', right, 14);
  }
}
