/** Pure streaming DSP, independent of Web Audio and the DOM.
 * Timestamps refer to analysis samples, not acoustic arrival at the microphone.
 * This is a broadband transient detector, NOT an instrument classifier.
 */
export class OnsetDetector {
  constructor(sampleRate, sensitivity = 55, { padMode = false } = {}) {
    if (!Number.isFinite(sampleRate) || sampleRate < 8000) throw new RangeError('Invalid sample rate');
    this.sampleRate = sampleRate;
    this.padMode = padMode;
    this.padCoefficient = Math.exp(-2 * Math.PI * 2300 / sampleRate);
    this.hop = Math.max(1, Math.round(sampleRate * 0.002));
    this.refractory = Math.round(sampleRate * (padMode ? .035 : .055));
    this.peakWindow = Math.round(sampleRate * 0.012);
    this.hpCoefficient = Math.exp(-2 * Math.PI * 30 / sampleRate);
    this.attackCoefficient = Math.exp(-2 * Math.PI * 700 / sampleRate);
    this.hatCoefficient = Math.exp(-2 * Math.PI * 2500 / sampleRate);
    this.reset();
    this.setSensitivity(sensitivity);
  }
  reset(preserveDecay = false) {
    const retained = {};
    if (preserveDecay) for (const key of ['previousInput','previousHighpass','previousAttack','attackBandEnvelope','previousAttackRms','hatStage1','hatStage2','previousHatInput','hatEnvelope','previousHatRms','previousRms','attackEnvelope','envelopeHold','quietFrames','baseline','noise','padInputs','padOutputs']) retained[key] = this[key];
    const previousOnset = this.lastOnset - this.position;
    this.position = 0;
    this.gapWarmup = preserveDecay ? 2 : 0;
    this.padInputs = [0,0,0,0]; this.padOutputs = [0,0,0,0];
    this.previousInput = 0;
    this.previousHighpass = 0;
    this.previousAttack = 0;
    this.hatStage1 = 0; this.hatStage2 = 0; this.previousHatInput = 0;
    this.hatSum = 0; this.hatEnvelope = 0; this.previousHatRms = 0;
    this.attackBandEnvelope = 0;
    this.previousAttackRms = 0;
    this.sum = 0;
    this.attackSum = 0;
    this.framePeak = 0;
    this.frameClipped = false;
    this.frameCount = 0;
    this.previousRms = 0;
    this.attackEnvelope = 0;
    this.envelopeHold = 0;
    this.quietFrames = 0;
    this.baseline = 0;
    this.noise = 0.0004;
    this.lastOnset = -Infinity;
    this.pending = null;
    this.monitorSum = 0;
    this.monitorPeak = 0;
    this.monitorCount = 0;
    this.monitorClipped = 0;
    if (preserveDecay) { Object.assign(this, retained); this.lastOnset = previousOnset; }
  }
  releaseSpeakerClick() {
    // Called only for a recognized speaker tone, not for drum/pad candidates.
    this.lastOnset = -Infinity; this.attackEnvelope = 0; this.attackBandEnvelope = 0; this.hatEnvelope = 0;
    this.baseline = 0;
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
      let signal = x;
      if (this.padMode) for (let stage=0;stage<4;stage++) {
        const filtered = signal - this.padInputs[stage] + this.padCoefficient * this.padOutputs[stage];
        this.padInputs[stage] = signal; this.padOutputs[stage] = filtered; signal = filtered;
      }
      const highpass = signal - this.previousInput + this.hpCoefficient * this.previousHighpass;
      const attack = signal - this.previousInput + this.attackCoefficient * this.previousAttack;
      this.previousAttack = attack;
      this.attackSum += attack * attack;
      const hat1 = signal - this.previousInput + this.hatCoefficient * this.hatStage1;
      const hat2 = hat1 - this.previousHatInput + this.hatCoefficient * this.hatStage2;
      this.hatStage1 = hat1; this.previousHatInput = hat1; this.hatStage2 = hat2;
      this.hatSum += hat2 * hat2;
      this.previousInput = signal;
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
    const hatRms = Math.sqrt(this.hatSum / this.hop);
    const attackRms = Math.sqrt(this.attackSum / this.hop);
    const frameStart = this.position - this.hop + 1;
    const threshold = Math.max(this.floor, this.noise * this.noiseRatio);
    // A slow-release peak envelope bridges low-frequency half cycles. A new
    // strike must rise above the existing decay, not merely above a trough.
    const seconds = this.hop / this.sampleRate;
    if (this.envelopeHold > 0) this.envelopeHold -= this.hop;
    else this.attackEnvelope *= Math.exp(-seconds / .22);
    this.attackBandEnvelope *= Math.exp(-seconds / .1);
    this.quietFrames = rms < this.attackEnvelope * .04 ? this.quietFrames + 1 : 0;
    if (this.quietFrames * seconds >= .025) { this.attackEnvelope = 0; this.attackBandEnvelope = 0; }
    const bodyAttack = rms > this.attackEnvelope * 1.2 && rms > threshold && rms > this.baseline * this.riseRatio &&
      rms > this.previousRms * 1.15;
    // A fresh beater/snare attack can emerge while a low body is still ringing.
    const brightAttack = attackRms > this.attackEnvelope * .2 && attackRms > threshold && attackRms > this.attackBandEnvelope * 1.4 && attackRms > this.previousAttackRms * 1.5;
    // A quiet hat must not compete with the bass drum's broadband envelope.
    // Two high-pass stages limit low-frequency leakage into this independent gate.
    this.hatEnvelope *= Math.exp(-seconds / (this.padMode ? .065 : .032));
    const hatAttack = hatRms > Math.max(this.floor * .3, this.noise) && hatRms > this.hatEnvelope * 1.6 && hatRms > this.previousHatRms * 1.8;
    // A missing quantum can create a high-frequency edge in a continuing
    // bass wave. During the first two frames, require a new body attack too.
    const spectralAttack = this.gapWarmup <= 0 && (brightAttack || hatAttack);
    this.gapWarmup = Math.max(0, this.gapWarmup - 1);
    // A sharp treble attack can follow a drum before its body has decayed.
    const distinctHat = !this.padMode && this.gapWarmup === 0 && hatAttack &&
      hatRms > this.hatEnvelope * 3 && hatRms > this.previousHatRms * 4;
    const guard = distinctHat ? this.sampleRate * .034 : this.refractory;
    const onset = (bodyAttack || spectralAttack) && frameStart - this.lastOnset >= guard;
    if (onset) {
      this.lastOnset = frameStart;
      this.pending = {
        sampleIndex: frameStart,
        time: frameStart / this.sampleRate,
        peak: this.framePeak,
        clipped: this.frameClipped,
      };
    }
    if (rms > this.attackEnvelope) {
      this.attackEnvelope = rms;
      this.envelopeHold = Math.round(this.sampleRate * .035);
    }
    this.baseline += (rms - this.baseline) * (1 - Math.exp(-seconds / 0.035));
    // Follow quiet background slowly; never teach a large transient as the noise floor.
    if (rms < Math.max(this.floor, this.noise * 2)) {
      this.noise += (rms - this.noise) * (1 - Math.exp(-seconds / 0.8));
    }
    this.hatEnvelope = Math.max(this.hatEnvelope, hatRms);
    this.previousHatRms = hatRms; this.hatSum = 0;
    this.attackBandEnvelope = Math.max(this.attackBandEnvelope, attackRms);
    this.previousAttackRms = attackRms;
    this.attackSum = 0;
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
