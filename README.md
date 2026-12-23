# Prestin

A local-first acoustic drum practice tool for iPhone Safari.

**App:** https://jarmovalmari.github.io/Prestin/

## v0.5 simultaneous kit hits

The main view has hi-hat, snare, and bass-drum lanes in that order. Each detected, matched hit is a dot. Clipped and uncertain hits stay visible as hollow dots; unclassified events have a separate lane only when needed. With the optional click enabled, dots accumulate around a timing center; a smoothed distribution shows the last 32 matched hits per lane, up to 30 seconds. A narrow group means consistent placement. Its position indicates ahead/behind relative to the click after latency correction. The curve is computed from observations, not a fitted or simulated Gaussian.

The click is scheduled on the audio clock, with adjustable BPM and quarter/eighth/triplet/sixteenth grids. With Click off, choose the subdivision you play and start a steady groove. Auto BPM estimates the pulse from your hits. Once enough kick or hi-hat strikes are available, the snare lane measures against that pulse. Otherwise the estimate uses your overall playing. A small spread means consistent placement, even when the snare sits behind the pulse.

The estimate can land at half or double tempo. When the pulse is unclear the lanes show activity only. Shared attacks have one timestamp, so they do not count toward individual timing statistics.

## Simultaneous hits

Tap **Recalibrate kit** once after upgrading from 0.4. Play six isolated strokes per instrument with natural variation, including normal kick beater accents. Choose Auto. The old profile remains usable with limited overlap detection until a successful recalibration.

One attack can now light up kick, snare and hi-hat together. The session counter counts the shared attack once. Each matching lane displays its own dot. Hollow dots on the timing grid share one onset, so they do not supply independent limb timing or enter timing statistics. Saturated signals and attacks over substantial ringing use conservative single-source handling. A faint source may be missed.

## Playing along with music

Play music through headphones, leave Click off and tap Start. Prestin requests a mixable audio session where the browser supports it. iOS may still pause music when the mic opens. Try resuming with the headphone button while keeping Safari visible. Prestin has no access to the track or its beat.

## Practice pad

Select **Mode → Practice pad** and tap **Start**. This mode has one lane, needs no kit calibration, and enables the speaker click. Keep the speaker at a moderate level. It requests browser echo cancellation and uses frequency/short-tone rejection for remaining metronome clicks; it does not blank every beat, so pad attacks on the click can still be counted.

Speaker mode has its own manually adjustable latency correction. The initial 71 ms is a preset, not a speaker-route measurement. Headphone loopback measurement stays in kit mode because echo-cancelled speaker capture is a different processing path. Speaker filtering, soft pad hits beside loud clicks, reverberant rooms, and actual iPhone routing still need physical testing.

## First timing session

1. Open the app directly in Safari. Keep it visible and the screen unlocked.
2. Tap **Calibrate kit**. Play six isolated bass-drum hits, then six snare hits, then six hi-hat hits, advancing with **Next**. Use normal variations of intensity and leave space between hits. Four examples per instrument train the profile; two are held out for a small check. A successful check saves fingerprints locally, not audio.
3. Wear headphones, enable **Click**, and choose BPM and the subdivision you intend to play. Speaker clicks can themselves trigger detections.
4. Latency starts at **71 ms**, the founder's wired-iPhone preset. Adjust **Latency** directly, or open **Settings & details → Headphone latency → Measure**, place a wired headphone beside the active microphone, and tap **Play test clicks**. Keep quiet for eight clicks. A stable measurement replaces the value; a failed test preserves it.
5. Tap **Start** and play. Watch **Centered**, **ahead**, **behind**, and spread in each lane. The app subtracts the explicit latency correction from captured timestamps. It never centers from your playing. Increasing latency moves dots earlier; decreasing it moves them later.
6. Tap **Stop**. Summaries, export, input level, sensitivity, tolerance, and history are under **Settings & details**.

If calibration cannot separate your sounds, choose a **manual single-instrument mode** in Settings and play that instrument alone. These are explicitly manual labels, not recognition. Moving the phone or changing the audio route calls for recalibrating the kit and measuring latency again.

## What the feedback means

- **71 ms is a preset, not a validated measurement of your device.** Manual and measured values are saved locally and identified in the timing view. Set center/Recenter have been removed.
- Click measurement schedules eight unequally spaced pulses on the capture audio clock. It requires at least six unambiguous, unclipped responses within 0–350 ms, a middle-80% spread no greater than 8 ms, and no response more than 12 ms from the median. Missed/duplicate responses are excluded; excessive background detections, clipping, gaps, or inconsistent delay reject the run. There is no modulo-beat pairing.
- This measures the current output → acoustic path → active microphone → detector delay. It includes sound travel and click detection error, and does not establish exact drum-onset accuracy. Safari may choose a headset microphone; keep the same route during measurement and playing. Recheck after changing devices, routes, or phone placement.
- Timing uses the nearest selected subdivision. The app does not infer your intended pattern, detect missing notes, or judge intentional syncopation. Choose a suitable grid. Changes of BPM/grid, a new session, long input gaps, and clock resets clear displayed timing history, while the explicit latency setting is retained.
- The center band defaults to ±20 ms and is adjustable. Spread is the width between the 10th and 90th percentiles, not a confidence interval. There is no overall playing score.
- **Auto labels are experimental.** The kit matcher uses frequency-band balance, zero crossings, crest factor, and early/late energy. Ambiguous and out-of-profile inputs remain visible as unclassified. Clipped inputs may retain a recognizable label, but are marked uncertain. After recalibration, any pair or all three instruments may appear when the spectrum clearly supports each source; these are excluded from precision statistics. Overlapping sources can still merge or be mislabeled; this is not multi-instrument source separation. Six held-out synthetic or calibration hits do not establish real-world recognition accuracy. New band energy is compared against two preceding windows so a quiet hi-hat can be distinguished from an already-ringing bass body; decay-only candidates are suppressed.
- The kit onset detector uses a decay-aware peak envelope, independent beater and hi-hat attack checks, and a 55 ms retrigger guard (34 ms for a distinct treble attack, 35 ms in pad mode). Fast flams/rolls and ghost notes can be missed. Resonance and other sounds can trigger it.
- Intensity is relative microphone level, not strike force or SPL. Clipping warnings detect near-full-scale digital samples; analog saturation below that threshold can be invisible.
- Hardware timing error, visual latency, real-kit recognition accuracy, iPhone routing, music coexistence, and 60-minute physical-device endurance remain unverified. No <5 ms, <50 ms, or recognition-percentage claim is made.

## Startup and interruptions

Empty startup audio blocks and duplicate render timestamps no longer trigger a fatal “skipped samples” error. Duplicate-timestamp blocks are discarded without inventing timestamps. Short gaps discard in-progress detections, re-anchor sample timestamps, and keep listening. Completed hits and the explicit timing reference survive gaps of up to 100 ms on a monotonic audio clock. Longer gaps or clock resets clear timing history without requiring repeated Start attempts. A track mute clears recent hits. A five-second absence of actual input, a disconnected microphone, a stopped audio context, or leaving Safari still ends the session with a recovery message.

If permission is denied, use Safari website settings → Microphone → Allow, then retry. If input is unavailable, close calling/recording apps and check external audio routing. The web app cannot reliably force the built-in microphone when headphones are connected.

## Development and validation

Node.js 22+ for tooling; no runtime dependencies or build step.

```sh
npm test
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/Prestin/` on the same computer. The local-only synthetic browser harness is at `/__tests/index.html`. Its three buttons exercise basic capture, calibration/timing/recovery, and speaker-pad/clipping flows. It never uses the hardware microphone. Phone testing uses the deployed HTTPS link.

Pure DSP lives in `docs/dsp`, audio lifecycle/scheduling in `docs/audio`, session/kit/timing state in `docs/model`, and lane rendering in `docs/ui`. Browser imports and styles are versioned to avoid stale cached scripts. See [architecture](documentation/ARCHITECTURE.md), [testing](documentation/TESTING.md), [iPhone checks](documentation/IPHONE_TEST.md), and [roadmap](documentation/ROADMAP.md).

## Deployment and privacy

GitHub Pages publishes `main` → `/docs` automatically. Run checks, commit, push, inspect the Pages deployment, and verify the actual HTTPS assets before calling a release live. No extra hosting account, backend, Xcode installation, or macOS update is needed.

No raw audio is recorded, uploaded, or stored. Short audio windows exist transiently in the worklet to derive fingerprints. Sensitivity, latency correction, kit fingerprints, and up to 20 summaries use local storage. Exports contain aggregate measurements, settings, and timing-reference validity, not recordings or device IDs. GitHub Pages receives ordinary static-file requests. Processing runs locally once loaded; offline reload/install support is not shipped.
