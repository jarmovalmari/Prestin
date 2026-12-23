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

## v0.2 changes (supersede the initial v0.1 choices above)

**Input gaps:** absence of an input quantum is no longer treated as fatal. Repeated render timestamps are dropped as duplicate quanta rather than being mistaken for clock resets. The worklet clears incomplete onset/feature state and re-anchors its sample origin on the next real block. It reports recovered gaps with signed sample-frame length. The UI keeps listening. Gaps of up to 100 ms on a forward clock preserve the personal timing center and completed-hit distributions; long gaps or backward resets invalidate them. A transient track mute is given the five-second input watchdog grace period rather than immediately failing startup. Frame timestamps remain based on currentFrame plus actual processed samples, never rendering time.

**Features and classification:** a 120 ms sample ring supplies 32 ms onset windows. Only normalized eight-element fingerprints leave the worklet: four band-energy ratios, zero-crossing rate, crest factor, early energy, and late energy. No recordings are retained. The nearest local kit template must pass radius, separation, clipping, and mixture-rejection checks. Output is a tentative instrument or unknown with an internal reason; distance scores are not probabilities. This conservative heuristic has no validated real-kit accuracy claim and cannot guarantee rejection of all overlaps.

**Calibration:** six hits per class, with first four for training and last two held out. All six held-out examples across the three classes must match before the profile replaces the prior local profile. Cancellation/failure preserves the prior profile. This is a tiny sanity check, not an accuracy estimate. Manual single-instrument labeling is available separately and clearly named.

**Timing:** a look-ahead timer fills oscillator/gain events scheduled on the same AudioContext as capture. Its timer never supplies hit or beat timestamps. Late schedulers cancel their outstanding queue and restart with a fresh reference, avoiding click bursts and invalid comparisons. The nearest selected grid subdivision defines phase. Input/output hardware latency remains uncalibrated. Set center uses an explicit circular phase fit to at least eight steady classified hits; this is a personal baseline, not a measurement of device latency. It does not update automatically.

**Display:** three instrument lanes replace the old intensity timeline. Dots are individual observations; a Gaussian-kernel density trace (not a fitted Gaussian) appears after four measured hits. The center band represents a chosen tolerance. Median placement and middle-80% spread use up to 32 hits per instrument, no older than 30 seconds. Clipped events do not contribute timing estimates. Unclassified events are counted separately. With Click off, lanes show activity until a pulse is available.

The pulse tracker searches 60–180 BPM in half-BPM steps on the selected subdivision. It compares circular phase concentration and inliers over at most 32 distinct unclipped attacks within ten seconds. It requires eight attacks spanning at least 1.6 seconds and favors recent kick and hat anchors when available. It measures each hit against the prior prediction, with no output latency correction. Ambiguous fits or 1.8 seconds of silence withdraw the reference. The estimate follows the drummer and cannot detect drift against a recording.

**Limits:** forward gaps can contain missed hits. Preserving a personal center across a brief gap assumes the device route is unchanged; a route change requires a new center. Quantization, acoustic propagation, OS processing, microphone position, and overlapping sources remain error sources. Instrument confidence and “good playing” are not quantified.

## v0.3 changes (supersede personal-center timing above)

The body-onset path now compares each energy frame with a held, slow-release peak envelope (35 ms hold, 220 ms release), bridging low-frequency troughs. A 700 Hz high-pass attack path with a 60 ms envelope release identifies a new beater attack over existing bass resonance. Both paths share the 55 ms guard. Sustained near-silence relative to the envelope rearms detection. These heuristics suppress the new beating-tail fixtures without imposing a long fixed bass lockout; quiet strokes under loud tails can still be missed. Peak intensity is collected after onset; it never replaces the attack's sample timestamp.

TimingReference now subtracts explicit latencyMs (default 71), then matches the nearest grid point. There is no fitting to played hits. Manual edits recompute the displayed window against the same click epoch. The correction/source persist independently of sessions and are exported. Reference restarts discard the visible hit window but retain the correction.

LatencyMeasurement uses eight unequally spaced audio-clock click times, pairing detected onsets only in an absolute 0–350 ms window. Six unique unclipped responses are required, with middle-80% spread ≤8 ms and every accepted response within 12 ms of the median. Extra background events, clipping, input interruption during measurement, or poor consistency reject the run. Measurement does not use kit classification and saves no practice summary. Stop cancels oscillators and capture. It measures the full current route plus acoustic path/detector bias, not separate input/output latency or certified drum timing accuracy.

## v0.4 changes (supersede earlier hiding/rejecting of all clipped hits)

Kit detection adds an independent two-stage 2.5 kHz high-pass attack envelope; hats need not exceed the bass body's level. The 700 Hz attack release is lengthened to 100 ms. Before classification, four post-onset band energies are compared with the larger energies in two preceding 32 ms windows. Only bands rising more than 25% contribute a normalized new-attack signature when background is substantial. Decay-only candidates are suppressed unless clipped. This is conservative background subtraction, not source separation; weak fresh strikes under loud tails can still be missed.

The strict single-source classifier remains the calibration validator. Live matching additionally supports a new-band signature and distinct two-template mixtures in normalized band energy. Tentative overlaps are hollow and excluded from timing statistics. Clipped candidates can retain a single recognizable label or become unknown; they remain visible and excluded from statistics. Calibration accepts clipped fingerprints if held-out discrimination still succeeds. The software does not undo clipping or control hardware microphone gain.

Pad capture requests echoCancellation=true while leaving gain control/noise suppression disabled where supported. Detection alone uses a four-stage 2.3 kHz high-pass to attenuate click tones; raw monitoring and clipping remain unchanged. A phase-flexible fit to the two metronome tones checks the early 10 ms window. A recognizable click is discarded and releases the detector guard so an adjacent pad attack can trigger. A 32 ms secondary tone check uses scheduled click phase. No fixed beat-time blanking is used. Filtering introduces signal-dependent bias and cannot guarantee rejection of all room echoes. The 35 ms pad guard merges faster rolls.

Pad mode has one manual source label and separate persisted manual latency. Headphone loopback calibration is hidden in pad mode to avoid accepting a measurement made through a different echo-processing path. Mode changes require stopped capture. Mode and filtered-click counts are included in session summaries.

Short forward input gaps now preserve decay/filter history while clearing incomplete windows and rebasing timestamps. The first two energy frames after a gap require broadband attack evidence; a discontinuity edge alone must not become a fresh high-frequency strike. This can miss a weak high-frequency strike in the first ~4 ms after a real gap. Long gaps and clock resets still clear the detector state.

## 0.5 simultaneous detection

A Hann-windowed FFT of the 32 ms hit window provides ten normalized band powers. The taper reduces the influence of a short beater impulse. Calibration stores the average and maximum-distance envelope of six examples per instrument, after the original held-out check on the separate eight-feature fingerprints. That check does not validate mixtures. No waveform is retained.

For clean attacks, favor a single source within its learned variation. Fit nonnegative power contributions for all seven nonempty subsets. Compare square roots of normalized energies and require each member to materially improve the fit over alternatives lacking it. Low contributions, ambiguous fits, clipping and substantial pre-existing tails limit overlap detection. Simultaneous labels share one timestamp and are never treated as independent measurements of limb alignment. Legacy profiles keep their original fallback until recalibration.
