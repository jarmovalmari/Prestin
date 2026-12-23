# Changelog

## 0.6.0

- Estimate BPM and timing from microphone onsets with Click off. Prefer the kick and hi-hat as a reference for snare placement.
- Hide timing judgments when the pulse is unclear. Label estimated timing in the session summary.

## 0.5.0

- Learn ten frequency bands per instrument during kit calibration. Check isolated variation before testing all pairs and triples. Require independent evidence for each additional lane.
- Preserve older profiles and prompt for recalibration. Shared onsets remain excluded from per-limb timing statistics.


## 0.4.1

- Removed simultaneous kick/snare guesses from one onset to avoid phantom snare hits. True unison kick/snare strokes may appear as one event or remain unknown.
- Shortened treble masking after accents and allowed clear hat attacks after 34 ms.
- Requested ambient audio before click-off capture and restored the prior preference on stop, permission failure or click activation. Spotify coexistence still needs iPhone validation.

## 0.4.0 — 2026-12-20

- Added single-lane Practice pad mode with a speaker click, requested echo cancellation, spectral/tone rejection, and separate manual latency storage.
- Added independent high-frequency hat detection and pre-hit band-energy comparison to distinguish fresh attacks from bass tails.
- Retained recognizable clipped hits as hollow observations, kept unknown hits visible, and added conservative tentative two-template overlap labels. Uncertain hits do not contribute precise timing statistics.
- Expanded synthetic masking, mixed-source, clipping, speaker-click, nearby pad-strike, and browser lifecycle checks. Real-kit/physical-speaker accuracy remains unverified.

## 0.3.0 — 2026-12-20

- Added decay-aware bass retrigger suppression and a separate high-frequency attack path for fresh strikes over a ringing body. Onset sample timestamps remain separate from peak collection.
- Removed personal-center fitting; explicit persisted latency starts at 71 ms and is manually adjustable during playing.
- Added an eight-click headphone-to-microphone latency test with stable-response validation, cancellation, and failure preservation.
- Exported latency value/source, refreshed browser cache versions, and expanded synthetic DSP, latency, and browser loopback checks. Physical iPhone/kit validation remains required.

## 0.2.0 — 2026-12-19

- Recover from empty startup blocks and brief audio gaps instead of ending every affected session. Preserve timing across short forward gaps; invalidate it for longer gaps and clock resets.
- Replace the intensity timeline with hi-hat, snare, and bass-drum lanes, individual hit dots, observed timing distributions, and spread.
- Add an optional audio-clock metronome, subdivisions, explicit personal-center alignment, and adjustable tolerance.
- Add local kit calibration, experimental template matching with an unknown outcome, and explicit manual single-instrument modes.
- Extend regression tests for startup, gaps, fingerprints, calibration, timing and click scheduling. Physical iPhone/kit accuracy remains unverified.

## 0.1.1 — 2026-12-19

Versioned changed browser assets so cached scripts cannot restore removed UI or reference deleted elements.

Removed taglines, onboarding cards, empty-state prompts, persistent hints, and decorative headings. The practice screen now contains Start/Stop, three measurements, the timeline, input level, and sensitivity. History, export, and measurement notes are collapsed under Details; clipping guidance appears only while clipping.

## 0.1.0 — 2026-12-19

First functional web prototype: on-device microphone capture, AudioWorklet transient detection, sample-clock timestamps, scrolling intensity timeline, adjustable sensitivity, input meter, clipping warnings, session controls, interruption handling, local summaries, and export. Added deterministic DSP tests and repository/product/deployment documentation.

Instrument classification, calibration, tempo estimation, metronome, microtiming, dynamics targets, and offline reload support are deferred. Performance and accuracy targets remain unverified on an iPhone and an acoustic kit.
