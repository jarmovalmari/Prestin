# v0.1 validation record

Date: 19 December 2026. These results validate an initial prototype, not the aspirational product accuracy targets.

## Automated tests

`npm test` uses Node's built-in runner (28 tests). Coverage includes:

- Isolated low-, mid-, and broadband synthetic strikes at 44.1/48 kHz.
- Sample timestamp invariance across 128- and 317-sample input chunks.
- Quiet background, silence, DC offset, non-finite samples, tonal decay, and a deterministic cymbal-like noise decay.
- 80 ms-spaced strikes, a close reflected strike, and coincident synthetic sources. Coincident sources intentionally yield one unclassified event; this is not multi-instrument recognition.
- Quiet-hit sensitivity, monotonic peak intensity, either-polarity near-full-scale input, and meter reset.
- A one-hour session-data simulation with 72,000 events: bounded visual buffer and correct total count. This is not a one-hour audio/device endurance test.
- Storage bounds/corruption/failure, including a browser-style blocked localStorage getter.
- Mocked capture lifecycle: processing preferences, actual versus requested sample rate, track/context cleanup, pending permission cancellation, failed worklet initialization, denied permission, and stale-start isolation.
- Actual production worklet imported with simulated host globals: silent outputs, absolute sample timestamps, meter messages, discontinuity reporting, and sensitivity changes.

`npm run check` validates JavaScript syntax and referenced local imports/assets. It is not a full static type checker or Safari compatibility certification.

## Browser integration

The production interface was opened in the Codex in-app browser. An isolated local harness replaced only `getUserMedia` with a generated MediaStream. Actual browser AudioContext, MediaStreamAudioSourceNode, AudioWorklet, production capture code, DSP, session state, and UI were exercised. Eleven checks passed:

1. Synthetic stream reaches the worklet and produces at least six visible hits.
2. Audio-derived relative intensity appears.
3. Audio-clock duration advances.
4. Capture requests audio only.
5. Stop releases all stream tracks.
6. Stop displays a summary.
7. A summary is persisted locally.
8. The 390 px-wide interface has no horizontal overflow.
9. Sensitivity control updates.
10. Denied permission provides recovery guidance.
11. Denied capture does not show a listening state.

To reproduce: `npm run dev`, then open `http://127.0.0.1:4173/__tests/index.html` and press **Run integration checks**. The fixture is labeled synthetic and lives outside docs/. Test routes are only provided by the loopback development server; they are not published to Pages. Fixture summaries are on localhost, separate from the deployed origin.

Visual inspection prompted moving Start/Stop above the metrics on narrow screens. The production page was also checked in the available desktop panel. Responsive layout is not evidence of physical iPhone compatibility.

An attempted standalone headless Chrome/Playwright launch aborted in the execution sandbox. Its planned browser cases were not reported as passing; the supported in-app browser/harness checks above were used instead. An in-app browser-injected MutationObserver error was logged; Prestin source does not use MutationObserver and all harness assertions completed. Hardware microphone capture was not exercised in this environment.

## Still unverified

No real drum recordings or attached iPhone were supplied. Real-kit precision/recall, ghost notes, cymbal decay rejection in real rooms, simultaneous instrument recognition, Bluetooth/wired input routes, headphone music coexistence, input/visual latency, and 60-minute physical-device stability remain unverified. No recognition or timing-accuracy percentages are advertised.

Use IPHONE_TEST.md for the first physical test. For a future labeled corpus, report onset precision/recall, false detections per minute, onset-error percentiles against independent ground truth, instrument confusion matrices, and multi-label metrics by overlap type. Split training/calibration from evaluation by recording/session, and report device, room, dynamics, and microphone placement separately.


## Minimal interface revision — 19 December 2026

The 28 automated tests and syntax/asset checks passed after removing decorative and instructional UI. The browser harness passed all eleven checks again, including the 390 px overflow check; the summary is now available inside collapsed Details. Desktop visual review confirmed Start/Stop, measurements, timeline, input meter, and sensitivity without onboarding copy. The audio DSP is unchanged.


## v0.2 timing and startup regression — 19 December 2026

45 Node tests passed, plus syntax and local asset-reference checks. New coverage includes initially muted tracks, empty startup quanta, variable block lengths, short forward gaps, duplicate render timestamps, genuine clock resets, bounded feature windows, gain-normalized timbre/shape fingerprints, held-out calibration, ambiguous/rejected labels, phase wrapping, personal-center fitting, spread/density, audio-clock scheduling, and late-scheduler cancellation.

The full browser harness passed 23 assertions (11 capture checks and 12 calibration/timing checks). The extended flow captured six generated examples for each of kick/snare/hat through the production worklet, validated the held-out examples, saved the kit fingerprints, populated the snare lane, required explicit centering, and showed the expected delayed placement after a 45 ms DelayNode was inserted. The observed display read approximately 46 ms behind with the original and delayed clusters both visible. This validates response to a known synthetic delay, not microphone accuracy.

The sustained browser test also reproduced a one-quantum repeated render timestamp followed by a forward gap. The original implementation treated this as fatal; an intermediate change kept listening but cleared the center repeatedly. The final implementation drops duplicate-timestamp blocks and recovers short forward gaps without discarding the center. Regression tests cover this observed sequence. An injected recoverable UI message confirmed continued capture and subsequent hits. Long gaps and genuine clock resets remain separate validity events.

The synthetic browser fixture is outside the deployed docs/ directory. It substitutes only input audio, runs actual Web Audio capture/worklet processing, and explicitly labels the test source. It does not prove real-iPhone startup reliability, hardware input routing, headphone latency, or acoustic drum recognition. Those remain the founder's physical field tests. No real drum recordings were available in this task.

## v0.3 validation — 20 December 2026

- 52 Node tests pass, plus syntax/local-reference checks. New DSP fixtures at 44.1/48 kHz combine 25–60 Hz decays with 5/9/13 Hz beating. The prior detector repeatedly triggers on these inputs; the new detector yields one event. Separate tests retain 80/120/200 ms bass doubles with beater attacks over ringing bodies and the existing 80 ms noise-strike sequence.
- Timing tests verify the 71 ms subtraction sign, manual changes, nearest-grid/count-in behavior, and removal of fitting to played hits. Latency tests verify absolute pairing (including 300 ms delays), missing/doubled responses, silence, clipping, inconsistent delay, background activity, persistence, and fallback.
- 30 browser assertions passed across the basic capture and timing/calibration flows. Browser tests use a real AudioContext, AudioWorklet, and generated MediaStream. A test-only 71 ms DelayNode returns scheduled metronome clicks to the worklet; the measured value must agree within 3 ms. This validates software clock/processing integration, not physical hardware latency. The harness also checks kit calibration, manual persistence, input-gap recovery, cancellation, rejection of interrupted/noisy measurements without overwriting the correction, and track cleanup. The 390 px interface fits without horizontal overflow.
- No real acoustic recordings or iPhone hardware were available. Low-frequency false triggers are improved against synthetic regressions; real-room echoes, quiet doubles, overlapping sources, microphone routing, and signal-dependent onset bias remain unverified. Repeat latency measurements with the actual wired route and recheck when the route changes.

## v0.4 validation — 20 December 2026

- 41 browser assertions passed across capture, kit/latency, and pad/clipping flows; the final audio-gap changes were additionally checked with the capture and pad browser flows.
- 64 automated tests cover existing capture/timing/latency behavior plus independent quiet-hat detection over a .65-amplitude, long-decaying bass body; the complete worklet retains all six .045-amplitude hat fixtures and one bass event. New band-energy matching labels those new attacks as hats rather than reusing the ringing bass signature.
- Actual summed kick/hat, snare/hat, and kick/snare fixtures produce tentative paired labels. Actual hard-clipped calibration fixtures remain separable and identify a held-out clipped snare. Uncertain/clipped observations are excluded from timing statistics rather than hidden.
- Speaker-tone tests cover both metronome frequencies. Production-worklet tests keep broadband pad attacks at −40, −20, 0, +20 and +40 ms relative to clicks, without counting the isolated tone. Browser tests use actual scheduled oscillator audio through a 25 ms DelayNode, confirm zero pad hits from clicks alone, then count pad attacks coinciding with and 20 ms after clicks. Echo-cancellation constraints, a 390 px single-lane view, clipped-snare visibility, and track cleanup are checked.
- A mid-decay missing-input quantum no longer yields a second bass event. Fresh input after a silent gap and the prior startup/duplicate/backward-clock tests still pass. Short-gap spectral warmup is conservative and may lose weak attacks immediately adjacent to missing audio.
- All fixtures are synthetic. These tests do not establish recognition accuracy, iPhone echo-cancellation behavior, or rejection of reflected/distorted clicks in a real room. Very soft pads near loud clicks, fast rolls, quiet doubles under ringing tails, three-way overlaps, and clipping-induced harmonics remain risks. No claim is made that clipping has been repaired.

## 0.4.1

67 automated tests passed. Synthetic worklet events reached the hat classifier 44 ms after kick, 85 ms after a louder hat and 125 ms after snare. A kick with added midrange no longer generates a second snare label. The previous kick/snare pair expectation is intentionally retired. Test real unison strokes separately. Browser capture checks passed with the click off. Mock audio-session tests verify request order and restoration only. Confirm Spotify playback and simultaneous mic activity on the physical phone.

## 0.5 simultaneous detection

Synthetic tests cover isolated strokes, each pair and all three instruments at 44.1 and 48 kHz, with zero and 2 ms offsets. Separate kick fixtures vary pitch and beater amplitude. The browser test calibrates through the worklet, checks two isolated kicks produce no snare, then verifies five kick, three snare and three hat observations across six attacks. Actual drum, room, saturation and relative-level behavior remain unverified.

## 0.6.0 automatic pulse

Run `npm test` and the browser timing and calibration checks. The generated groove should show approximately 120 BPM with Click off and a snare 36 ms behind. Check that the isolated kick and simultaneous hit tests still pass.

On iPhone, calibrate the kit and play steady eighths with music in headphones. Compare centered, deliberately early and deliberately late backbeats. Leave space around some snares so they have independent timestamps. Check that spread grows with inconsistent placement. Rest for two seconds and confirm the estimate clears. Resume at another tempo. Record any half-time or double-time readings separately from placement errors. The track is outside the measurement.
