# Development roadmap

## v0.1: functional microphone foundation

Initial release: transient detection, level/clipping monitoring, intensity timeline, sensitivity, lifecycle handling, local summaries. Validate with the founder's acoustic kit before adding precision claims.

## After v0.3: detection evaluation and stronger kit recognition

Collect consented, labeled kick/snare/hi-hat examples across dynamics, rooms, microphone distances, and supported iPhones. Establish onset precision/recall, false detections per minute of decay/noise, and timing-error distributions. Improve onset detection with multiple bands and spectral/transient/decay features where evidence supports it.

v0.2 ships an initial calibration flow with held-out examples, local profiles, and an unknown/reject outcome. Validate and improve this with real acoustic recordings. Evaluate isolated and simultaneous strikes separately, including ghost notes under cymbals. Do not infer class from frequency alone. Use multi-label evaluation for overlap; no confidence percentage without a validated interpretation. Eventually supply an evaluated generic model so calibration becomes optional.

## Next: free-playing pulse and richer timing reference

Implement tempo candidates with half/double-time ambiguity and an uncertain/no-pulse state. Evaluate syncopation, swing, fills, tempo changes, and rests. Only then add current/average BPM, stability, drift, and history.

v0.2 includes an optional audio-clock metronome and subdivision grids. Extend this to time signatures and richer accents. UI timers may refill the scheduler but cannot schedule beats themselves. Measure output/input latency and headphone routing before offering microtiming comparisons. Without a valid reference, never show song-relative early/late measurements.

## Following phases: intentional timing and dynamics

v0.3 retains instrument lanes and tolerance bands, replacing personal centering with manual latency (71 ms preset) and a headphone-click measurement flow. Validate this against physical timing ground truth before adding per-instrument offsets (e.g. snare +15 ms). Then personalized relative-intensity targets, ceilings, variation and drift, quiet endurance, ghosts/accents, double strokes, limb balance, swing, fills, and groove consistency. Targets reflect the drummer's intention rather than a universal rigid grid.

## Wider testing and native evaluation

Expand useful summaries, opt-in field diagnostics and offline installation after basic capture is reliable. Verify continuous physical-device operation for 60 minutes, battery/thermal behavior, lifecycle recovery, and headphone music compatibility.

A native feasibility spike should compare AVAudioEngine capture and audio-session routing with Safari on the same device and fixtures. Evaluate SwiftUI for presentation, Accelerate for DSP, and Core ML only when a validated recognition model warrants it. Assess portable C++/Rust DSP versus shared algorithm specifications and fixtures before Android work. No Xcode installation or macOS upgrade is required for the current prototype.

## Claims are gated on evidence

48 kHz is a preference, not a guarantee. <5 ms timing error, <50 ms visual feedback, >95% isolated recognition, >90% simultaneous recognition, and 60-minute operation remain aspirations. Define test population, onset ground truth, confidence intervals, input/output routing, device versions and error metrics before claiming any target.
