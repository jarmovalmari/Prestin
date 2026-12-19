import { OnsetDetector } from '../dsp/onset-detector.js';

class PrestinProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.detector = new OnsetDetector(sampleRate, options.processorOptions?.sensitivity ?? 55);
    this.originFrame = null;
    this.nextMeter = 0;
    this.emitHit = (hit) => this.port.postMessage({ type: 'hit', ...hit,
      sampleIndex: this.originFrame + hit.sampleIndex,
      time: this.originFrame / sampleRate + hit.time });
    this.port.onmessage = ({ data }) => {
      if (data.type === 'sensitivity') this.detector.setSensitivity(data.value);
    };
  }
  process(inputs, outputs) {
    // Keep an active graph but NEVER monitor the microphone through the speaker.
    for (const channel of outputs[0] ?? []) channel.fill(0);
    const input = inputs[0]?.[0];
    if (!input?.length) return true;
    if (this.originFrame === null) this.originFrame = currentFrame;
    // A render discontinuity invalidates the detector's sample origin.
    if (currentFrame !== this.originFrame + this.detector.position) {
      this.port.postMessage({ type: 'discontinuity' });
      this.detector.reset();
      this.originFrame = currentFrame;
    }
    this.detector.process(input, this.emitHit);
    if (currentFrame >= this.nextMeter) {
      this.port.postMessage({ type: 'levels', ...this.detector.takeLevels(),
        time: (currentFrame + input.length) / sampleRate });
      this.nextMeter = currentFrame + sampleRate * 0.05;
    }
    return true;
  }
}
registerProcessor('prestin-onsets', PrestinProcessor);
