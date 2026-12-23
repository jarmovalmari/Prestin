export function microphoneError(error) {
  const messages = {
    NotAllowedError: 'Microphone access was not allowed. In Safari, open the website settings, allow Microphone, then try again.',
    SecurityError: 'Microphone access is blocked by browser security settings. Open Prestin directly in Safari over HTTPS.',
    NotFoundError: 'No microphone is available. Check your input device and try again.',
    NotReadableError: 'The microphone could not start. Close other recording or calling apps, then try again.',
    OverconstrainedError: 'This microphone could not use the requested settings. Disconnect external audio devices and try again.',
    AbortError: 'Microphone startup was interrupted. Tap Start listening to try again.',
  };
  return messages[error?.name] ?? error?.message ?? 'Audio could not start. Reload the page and try again.';
}

export class AudioCapture {
  constructor(onMessage, onInterrupted) {
    this.onMessage = onMessage;
    this.onInterrupted = onInterrupted;
    this.generation = 0;
    this.context = null;
    this.stream = null;
    this.node = null;
    this.source = null;
  }
  async start(sensitivity, mode = 'kit', mixMusic = false) {
    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access needs HTTPS and a supported browser. Open the published Prestin link directly in Safari.');
    }
    if (!globalThis.AudioContext || !globalThis.AudioWorkletNode) {
      throw new Error('This browser does not support the audio processing Prestin needs. Try a current Safari or Chrome browser.');
    }
    const generation = ++this.generation;
    let context, stream;
    const cancelled = () => generation !== this.generation;
    try {
      this.setMusicMix(mixMusic);
      context = new AudioContext({ latencyHint: 'interactive' });
      this.context = context;
      // Resume inside the tap handler, before awaiting the permission prompt.
      const resumed = context.resume();
      resumed.catch(() => {});
      const supported = navigator.mediaDevices.getSupportedConstraints();
      const audio = { channelCount: { ideal: 1 }, sampleRate: { ideal: 48000 } };
      for (const name of ['echoCancellation', 'noiseSuppression', 'autoGainControl']) {
        if (supported[name]) audio[name] = { ideal: name === 'echoCancellation' && mode === 'pad' };
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
      if (cancelled()) throw new DOMException('Cancelled', 'AbortError');
      this.stream = stream;
      await resumed;
      if (cancelled()) throw new DOMException('Cancelled', 'AbortError');
      if (!context.audioWorklet) throw new Error('AudioWorklet is unavailable. Try opening the published page directly in Safari.');
      await context.audioWorklet.addModule(new URL('./processor.js?v=0.5.0', import.meta.url));
      if (cancelled()) throw new DOMException('Cancelled', 'AbortError');
      if (context.state !== 'running') throw new Error('Audio was interrupted during startup. Tap Start listening to retry.');
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState !== 'live') throw new Error('The microphone is unavailable or muted. Check the audio route and try again.');
      this.node = new AudioWorkletNode(context, 'prestin-onsets', {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
        channelCount: 1, channelCountMode: 'explicit', processorOptions: { sensitivity, mode },
      });
      this.node.port.onmessage = ({ data }) => { if (!cancelled()) this.onMessage(data); };
      this.node.onprocessorerror = () => { if (!cancelled()) this.onInterrupted('Audio processing stopped. Start a new session to retry.'); };
      track.onended = () => { if (!cancelled()) this.onInterrupted('The microphone disconnected. Check your audio route and start again.'); };
      track.onmute = () => { if (!cancelled()) this.onMessage({ type: 'input-muted' }); };
      track.onunmute = () => { if (!cancelled()) this.onMessage({ type: 'input-resumed' }); };
      context.onstatechange = () => {
        if (!cancelled() && context.state !== 'running') this.onInterrupted('Audio was interrupted. Return to Safari and start a new session.');
      };
      this.source = context.createMediaStreamSource(stream);
      this.source.connect(this.node);
      this.node.connect(context.destination);
      const settings = track.getSettings();
      // Do not retain device IDs or labels in diagnostics or exports.
      return { startedAt: context.currentTime, sampleRate: context.sampleRate,
        inputSampleRate: settings.sampleRate ?? null, channelCount: settings.channelCount ?? null,
        echoCancellation: settings.echoCancellation ?? null,
        noiseSuppression: settings.noiseSuppression ?? null,
        autoGainControl: settings.autoGainControl ?? null,
        baseLatency: context.baseLatency ?? null };
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== 'closed') await context.close().catch(() => {});
      if (!cancelled()) await this.stop();
      throw error;
    }
  }
  setMusicMix(enabled) {
    // The browser can override this preference when microphone input opens.
    try {
      if (enabled && !this.restoreSession) {
        const session = navigator.audioSession;
        if (!session || typeof session.type !== 'string') return;
        const previous = session.type;
        session.type = 'ambient';
        this.restoreSession = () => { if (session.type === 'ambient') session.type = previous; };
      } else if (!enabled && this.restoreSession) {
        const restore = this.restoreSession;
        this.restoreSession = null;
        restore();
      }
    } catch { /* Optional API. Standard microphone capture remains available. */ }
  }
  setSensitivity(value) { this.node?.port.postMessage({ type: 'sensitivity', value }); }
  get time() { return this.context?.currentTime ?? 0; }
  async stop() {
    this.generation++;
    this.setMusicMix(false);
    const { context, stream, node, source } = this;
    this.context = this.stream = this.node = this.source = null;
    if (context) context.onstatechange = null;
    if (node) { node.port.onmessage = null; node.onprocessorerror = null; node.port.close(); node.disconnect(); }
    source?.disconnect();
    stream?.getTracks().forEach((track) => { track.onended = track.onmute = track.onunmute = null; track.stop(); });
    if (context && context.state !== 'closed') await context.close().catch(() => {});
  }
}
