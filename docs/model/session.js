export class Session {
  constructor(startedAt, settings, sensitivity) {
    this.startedAt = startedAt;
    this.date = new Date().toISOString();
    this.settings = settings;
    this.sensitivityStart = sensitivity;
    this.sensitivityEnd = sensitivity;
    this.sensitivityChanges = 0;
    this.events = [];
    this.count = 0;
    this.peak = 0;
    this.clippedSamples = 0;
    this.observedSamples = 0;
    this.lastAudioTime = startedAt;
    this.recoveredGaps = 0;
  }
  addHit(hit) {
    if (!Number.isFinite(hit.time) || hit.time < this.startedAt) return;
    this.count++;
    this.peak = Math.max(this.peak, hit.peak);
    this.events.push({ ...hit, time: hit.time - this.startedAt });
    this.trim(hit.time - this.startedAt);
  }
  trim(time) {
    let remove = 0;
    while (remove < this.events.length && this.events[remove].time < time - 12) remove++;
    if (remove) this.events.splice(0, remove);
    if (this.events.length > 1024) this.events.splice(0, this.events.length - 1024);
  }
  addLevels(levels) {
    this.lastAudioTime = Math.max(this.lastAudioTime, levels.time);
    this.peak = Math.max(this.peak, levels.peak);
    this.clippedSamples += levels.clippedSamples;
    this.observedSamples += levels.samples;
  }
  setSensitivity(value) {
    if (value !== this.sensitivityEnd) this.sensitivityChanges++;
    this.sensitivityEnd = value;
  }
  summary(reason = 'Stopped by drummer') {
    return { version: '0.6.0', date: this.date, duration: Math.max(0, this.lastAudioTime - this.startedAt),
      detectedTransients: this.count, peak: this.peak, clippedSamples: this.clippedSamples,
      observedSamples: this.observedSamples, settings: this.settings,
      sensitivityStart: this.sensitivityStart, sensitivityEnd: this.sensitivityEnd,
      sensitivityChanges: this.sensitivityChanges, recoveredGaps: this.recoveredGaps, reason };
  }
}
export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60).toString().padStart(2, '0')}:${(total % 60).toString().padStart(2, '0')}`;
}
