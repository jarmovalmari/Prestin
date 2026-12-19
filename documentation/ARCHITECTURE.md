# Architecture and decisions

## Capture and ownership

A tap creates/resumes AudioContext before awaiting microphone permission. Capture requests mono, ideally 48 kHz, and processing disabled when the browser exposes the relevant constraints. Actual processing rate comes from AudioContext; input settings are reported separately because the browser may resample.

AudioCapture owns the context, stream, source, and worklet. A generation counter invalidates pending start operations; late-arriving permission grants release their tracks after cancellation. Stop disconnects nodes, closes the port/context, and stops every track. A silent worklet output keeps the processing graph connected without playing the input. No audio buffers are copied to the UI or persisted.

Foreground-only sessions are intentional in v0.1. Visibility changes and audio interruptions end the session with a clear message. A 2.5-second meter heartbeat watchdog catches missing input. The UI never tries to maintain a misleading session across a gap. Screen Wake Lock is opportunistic; users must still keep the screen awake.

## DSP

The pure OnsetDetector consumes arbitrary Float32Array chunks with no browser dependency. A first-order 30 Hz high-pass reduces DC/rumble. Non-overlapping ~2 ms energy frames feed a slowly varying baseline and a quiet-background estimate. A candidate must exceed an absolute sensitivity floor, noise threshold, baseline rise ratio, and previous-frame rise. A 55 ms refractory period suppresses immediate reflections. A ~12 ms peak window provides relative intensity.

This inexpensive, amplitude-based initial detector is designed to be understandable and testable. It is not a robust polyphonic drum transcription model. It lacks spectral/transient classification, multi-band onset analysis, adaptive de-reverberation, and a real-kit validation corpus. Loud steady noise and modulated cymbal tails remain risks. A refractory guard necessarily merges some close strokes.

An event stores the start sample of the triggering energy frame, not the UI delivery timestamp. The worklet adds its AudioContext frame origin and checks for discontinuities. The frame window and threshold crossing introduce signal-dependent onset error, in addition to unknown physical capture latency. Synthetic fixture alignment is not evidence for physical timing accuracy.

Near-full-scale sample counts are separate from intensity estimates. The input meter uses raw peak amplitude. Both analog saturation below digital full scale and device processing remain unknowable from these samples alone.

## UI and session data

Canvas renders at up to 30 fps using the audio clock for timeline position. Rendering latency does not define onset timestamps. An eight-second view draws events from a bounded twelve-second buffer (maximum 1,024 events). Session count and peak/clipping aggregates are maintained separately, so a long session does not accumulate unbounded hit history. Audio samples stay only inside the processor's streaming state.

Session duration in summaries uses the latest audio heartbeat, rather than UI wall time. This can undercount a stop by about one meter interval (~50 ms); partial peak windows and queued events at stop may be omitted. Exports are aggregate summaries only, not a full event recording.

Local storage operations are fallible. Corrupt/full/unavailable storage never blocks microphone functionality. Up to 20 summaries are retained. The app warns if a stopped session could not be saved and still allows export from memory.

## Delivery

Plain ES modules, HTML, CSS, and Canvas are sufficient. No runtime packages, bundler, web framework, backend, service worker, analytics, or fonts from third parties. GitHub Pages serves docs/ directly. This minimizes initial dependencies and cache invalidation problems while the audio engine evolves.

## Portability and next seams

Keep DSP math separated from Web Audio glue. Future modules should own classification, tempo, timing reference, dynamics, calibration, and persistence independently. Before a native port, establish labeled fixtures and a common event schema with unknown labels, per-source confidence semantics, overlap flags, and validity metadata. Do not port browser quirks into the mathematical core.

References: [Web Audio specification](https://www.w3.org/TR/webaudio/), [Media Capture and Streams constraints/settings](https://www.w3.org/TR/mediacapture-streams/), [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Browser capability reports do not replace physical iPhone tests.
