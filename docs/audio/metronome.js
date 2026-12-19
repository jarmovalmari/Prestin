// UI timer only fills the queue. Every sound is scheduled on AudioContext time.
export class Metronome {
  constructor(context, onGap = () => {}) { this.context = context; this.onGap = onGap; this.nodes = new Set(); this.timer = null; }
  start(reference) {
    this.stop(); this.reference = reference; this.next = reference.epoch; this.index = 0;
    this.tick(); this.timer = setInterval(() => this.tick(), 25);
  }
  tick() {
    const now = this.context.currentTime;
    if (this.next < now) {
      // Never burst overdue clicks or measure against an inaudible skipped grid.
      this.stop(); this.onGap(); return;
    }
    while (this.next < now + .12) {
      this.schedule(this.next, this.index % this.reference.subdivision === 0);
      this.next += this.reference.step; this.index++;
    }
  }
  schedule(time, accented) {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.frequency.value = accented ? 1400 : 1000;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(accented ? .08 : .045, time + .001);
    gain.gain.exponentialRampToValueAtTime(.0001, time + .022);
    oscillator.connect(gain); gain.connect(this.context.destination);
    const item = { oscillator, gain }; this.nodes.add(item);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.nodes.delete(item); };
    oscillator.start(time); oscillator.stop(time + .025);
  }
  stop() {
    clearInterval(this.timer); this.timer = null;
    for (const { oscillator, gain } of this.nodes) {
      oscillator.onended = null;
      try { oscillator.stop(); } catch { /* Already ended. */ }
      oscillator.disconnect(); gain.disconnect();
    }
    this.nodes.clear();
  }
}
