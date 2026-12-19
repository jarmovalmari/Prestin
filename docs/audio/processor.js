import { OnsetDetector } from '../dsp/onset-detector.js?v=0.2.0';
import { FeatureWindows } from '../dsp/features.js?v=0.2.0';

class PrestinProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.detector = new OnsetDetector(sampleRate, options.processorOptions?.sensitivity ?? 55);
    this.features = new FeatureWindows(sampleRate);
    this.originFrame = null;
    this.nextMeter = 0;
    this.hadInput = false;
    this.pendingGap = false;
    this.lastEndFrame = null;
    this.lastRenderFrame = null;
    this.emitHit = hit => this.features.add({ ...hit, sampleIndex: this.originFrame + hit.sampleIndex,
      time: this.originFrame / sampleRate + hit.time });
    this.deliverHit = hit => this.port.postMessage({ type: 'hit', ...hit });
    this.port.onmessage = ({ data }) => {
      if (data.type === 'sensitivity') this.detector.setSensitivity(data.value);
    };
  }
  process(inputs, outputs) {
    for (const channel of outputs[0] ?? []) channel.fill(0);
    const input = inputs[0]?.[0];
    if (!input?.length) {
      // Empty startup/input quanta are allowed. Never treat them as a fatal error.
      if (this.hadInput) this.pendingGap = true;
      this.originFrame = null;
      this.detector.reset();
      this.features.reset();
      return true;
    }
    if (currentFrame === this.lastRenderFrame) {
      // Some engines repeat a render quantum's timestamp during input warm-up.
      // Do not count it twice or invent a new timestamp for it. Drop partial hits.
      this.pendingGap = this.hadInput;
      this.originFrame = null;
      this.detector.reset(); this.features.reset();
      return true;
    }
    this.lastRenderFrame = currentFrame;
    const expected = this.originFrame === null ? null : this.originFrame + this.detector.position;
    if (expected !== null && currentFrame !== expected) {
      this.pendingGap = this.hadInput;
      this.originFrame = null;
    }
    if (this.originFrame === null) {
      this.detector.reset();
      this.features.reset();
      this.originFrame = currentFrame;
      this.nextMeter = currentFrame;
    }
    if (this.pendingGap) {
      const gapFrames = this.lastEndFrame === null ? 0 : currentFrame - this.lastEndFrame;
      this.port.postMessage({ type: 'discontinuity', time: currentFrame / sampleRate, recovered: true, gapFrames, clockReset: gapFrames < 0 });
      this.pendingGap = false;
    }
    this.hadInput = true;
    this.lastEndFrame = currentFrame + input.length;
    this.features.push(input, currentFrame);
    this.detector.process(input, this.emitHit);
    this.features.flush(this.deliverHit);
    if (currentFrame >= this.nextMeter) {
      this.port.postMessage({ type: 'levels', ...this.detector.takeLevels(), time: (currentFrame + input.length) / sampleRate });
      this.nextMeter = currentFrame + sampleRate * .05;
    }
    return true;
  }
}
registerProcessor('prestin-onsets', PrestinProcessor);
