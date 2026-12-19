/** Pure streaming DSP, independent of Web Audio and the DOM.
 * Timestamps refer to analysis samples, not acoustic arrival at the microphone.
 * This is a broadband transient detector, NOT an instrument classifier.
 */
export class OnsetDetector {
  constructor(sampleRate, sensitivity = 55) {
    if (!Number.isFinite(sampleRate) || sampleRate < 8000) throw new RangeError('Invalid sample rate');
    this.sampleRate = sampleRate;
    this.hop = Math.max(1, Math.round(sampleRate * 0.002));
    this.refractory = Math.round(sampleRate * 0.055);
    this.peakWindow = Math.round(sampleRate * 0.012);
    this.hpCoefficient = Math.exp(-2 * Math.PI * 30 / sampleRate);
    this.reset();
    this.setSensitivity(sensitivity);
  }
  reset() {
    this.position = 0;
    this.previousInput = 0;
    this.previousHighpass = 0;
    this.sum = 0;
    this.framePeak = 0;
    this.frameClipped = false;
    this.frameCount = 0;
    this.previousRms = 0;
    this.baseline = 0;
    this.noise = 0.0004;
    this.lastOnset = -Infinity;
    this.pending = null;
    this.monitorSum = 0;
    this.monitorPeak = 0;
    this.monitorCount = 0;
    this.monitorClipped = 0;
  }
  setSensitivity(value) {
    if (!Number.isFinite(value)) return;
    this.sensitivity = Math.max(0, Math.min(100, value));
    const s = this.sensitivity / 100;
    this.floor = 0.018 * Math.pow(0.08, s);
    this.riseRatio = 2.4 - s * 0.9;
    this.noiseRatio = 5 - s * 2;
  }
  process(samples, onHit) {
    for (let i = 0; i < samples.length; i++) {
      const x = Number.isFinite(samples[i]) ? samples[i] : 0;
      const amplitude = Math.abs(x);
      const clipped = amplitude >= 0.985;
      const highpass = x - this.previousInput + this.hpCoefficient * this.previousHighpass;
      this.previousInput = x;
      this.previousHighpass = highpass;
      this.sum += highpass * highpass;
      this.framePeak = Math.max(this.framePeak, amplitude);
      this.frameClipped ||= clipped;
      this.monitorSum += x * x;
      this.monitorPeak = Math.max(this.monitorPeak, amplitude);
      this.monitorClipped += clipped ? 1 : 0;
      this.monitorCount++;
      if (this.pending) {
        this.pending.peak = Math.max(this.pending.peak, amplitude);
        this.pending.clipped ||= clipped;
        if (this.position >= this.pending.sampleIndex + this.peakWindow) {
          onHit(this.pending);
          this.pending = null;
        }
      }
      this.frameCount++;
      if (this.frameCount === this.hop) this.finishFrame();
      this.position++;
    }
  }
  finishFrame() {
    const rms = Math.sqrt(this.sum / this.hop);
    const frameStart = this.position - this.hop + 1;
    const threshold = Math.max(this.floor, this.noise * this.noiseRatio);
    const onset = rms > threshold && rms > this.baseline * this.riseRatio &&
      rms > this.previousRms * 1.15 && frameStart - this.lastOnset >= this.refractory;
    if (onset) {
      this.lastOnset = frameStart;
      this.pending = {
        sampleIndex: frameStart,
        time: frameStart / this.sampleRate,
        peak: this.framePeak,
        clipped: this.frameClipped,
      };
    }
    const seconds = this.hop / this.sampleRate;
    this.baseline += (rms - this.baseline) * (1 - Math.exp(-seconds / 0.035));
    // Follow quiet background slowly; never teach a large transient as the noise floor.
    if (rms < Math.max(this.floor, this.noise * 2)) {
      this.noise += (rms - this.noise) * (1 - Math.exp(-seconds / 0.8));
    }
    this.previousRms = rms;
    this.sum = 0;
    this.framePeak = 0;
    this.frameClipped = false;
    this.frameCount = 0;
  }
  takeLevels() {
    const result = {
      rms: Math.sqrt(this.monitorSum / Math.max(1, this.monitorCount)),
      peak: this.monitorPeak,
      clippedSamples: this.monitorClipped,
      samples: this.monitorCount,
    };
    this.monitorSum = 0;
    this.monitorPeak = 0;
    this.monitorCount = 0;
    this.monitorClipped = 0;
    return result;
  }
}
export function amplitudeToDb(amplitude) {
  return amplitude > 0 ? Math.max(-100, 20 * Math.log10(amplitude)) : -100;
}
export function relativeIntensity(peak) {
  return Math.max(0, Math.min(100, (amplitudeToDb(peak) + 60) / 60 * 100));
}
