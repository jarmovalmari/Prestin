# Prestin

A local-first acoustic drum practice tool for iPhone Safari.

**App:** https://jarmovalmari.github.io/Prestin/

## v0.2: see placement, not just activity

The main view has hi-hat, snare, and bass-drum lanes in that order. Each detected, matched hit is a dot. With the optional click enabled, dots accumulate around a timing center; a smoothed distribution shows the last 32 matched hits per lane, up to 30 seconds. A narrow group means consistent placement. Its position indicates ahead/behind relative to your chosen center. The curve is computed from observations, not a fitted or simulated Gaussian.

The click is scheduled on the audio clock, with adjustable BPM and quarter/eighth/triplet/sixteenth grids. It is not a free-playing BPM estimator. Without the click, lanes show activity only and give no timing judgment.

## First timing session

1. Open the app directly in Safari. Keep it visible and the screen unlocked.
2. Tap **Calibrate kit**. Play six isolated bass-drum hits, then six snare hits, then six hi-hat hits, advancing with **Next**. Use normal variations of intensity and leave space between hits. Four examples per instrument train the profile; two are held out for a small check. A successful check saves fingerprints locally, not audio.
3. Wear headphones, enable **Click**, and choose BPM and the subdivision you intend to play. Speaker clicks can themselves trigger detections.
4. Tap **Start**. After at least eight steady, classified hits, tap **Set center** to adopt your current pocket as a personal reference.
5. Keep playing. Watch each lane's dots and spread. After centering, the lane can show **Centered**, **ahead**, or **behind**. **Recenter** is always explicit; the app does not silently move the target to follow you.
6. Tap **Stop**. Summaries, export, input level, sensitivity, tolerance, and history are under **Settings & details**.

If calibration cannot separate your sounds, choose a **manual single-instrument mode** in Settings and play that instrument alone. These are explicitly manual labels, not recognition. Moving the phone or changing the audio route calls for recalibrating the kit and setting a new center.

## What the feedback means

- **Center is personal, not a hardware latency calibration.** The app does not yet know the physical microphone/headphone delay. Setting the center absorbs your current placement as well as that delay. You can measure subsequent consistency and drift relative to that baseline; you cannot prove absolute alignment to the physical beat from these values.
- Before centering, the view is marked **Timing unaligned** and reports spread rather than grading placement. Ahead/behind describes placement, not a proven rushing/dragging tempo trend.
- Timing uses the nearest selected subdivision. The app does not infer the intended rhythmic pattern, detect missing notes, or judge intentional syncopation. Choose a suitable grid. Changes of BPM/grid, a new session, long input gaps, and clock resets clear the center.
- The center band defaults to ±20 ms and is adjustable. Spread is the width between the 10th and 90th percentiles, not a confidence interval. There is no overall playing score.
- **Auto labels are experimental.** The kit matcher uses frequency-band balance, zero crossings, crest factor, and early/late energy. Ambiguous/out-of-profile/clipped inputs can remain unclassified. Overlapping sources can still merge or be mislabeled; this is not multi-instrument source separation. Six held-out synthetic or calibration hits do not establish real-world recognition accuracy.
- The onset detector has a 55 ms retrigger guard. Fast flams/rolls and ghost notes can be missed. Resonance and other sounds can trigger it.
- Intensity is relative microphone level, not strike force or SPL. Clipping warnings detect near-full-scale digital samples; analog saturation below that threshold can be invisible.
- Hardware timing error, visual latency, real-kit recognition accuracy, iPhone routing, music coexistence, and 60-minute physical-device endurance remain unverified. No <5 ms, <50 ms, or recognition-percentage claim is made.

## Startup and interruptions

Empty startup audio blocks and duplicate render timestamps no longer trigger a fatal “skipped samples” error. Duplicate-timestamp blocks are discarded without inventing timestamps. Short gaps discard in-progress detections, re-anchor sample timestamps, and keep listening. Completed hits and the personal center survive gaps of up to 100 ms on a monotonic audio clock. Longer gaps or clock resets clear timing history/center without requiring repeated Start attempts. A track mute also invalidates the center. A five-second absence of actual input, a disconnected microphone, a stopped audio context, or leaving Safari still ends the session with a recovery message.

If permission is denied, use Safari website settings → Microphone → Allow, then retry. If input is unavailable, close calling/recording apps and check external audio routing. The web app cannot reliably force the built-in microphone when headphones are connected.

## Development and validation

Node.js 22+ for tooling; no runtime dependencies or build step.

```sh
npm test
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/Prestin/` on the same computer. The local-only synthetic browser harness is at `/__tests/index.html`. Its two buttons exercise basic capture and the calibration/timing/recovery flow. It never uses the hardware microphone. Phone testing uses the deployed HTTPS link.

Pure DSP lives in `docs/dsp`, audio lifecycle/scheduling in `docs/audio`, session/kit/timing state in `docs/model`, and lane rendering in `docs/ui`. Browser imports and styles are versioned to avoid stale cached scripts. See [architecture](documentation/ARCHITECTURE.md), [testing](documentation/TESTING.md), [iPhone checks](documentation/IPHONE_TEST.md), and [roadmap](documentation/ROADMAP.md).

## Deployment and privacy

GitHub Pages publishes `main` → `/docs` automatically. Run checks, commit, push, inspect the Pages deployment, and verify the actual HTTPS assets before calling a release live. No extra hosting account, backend, Xcode installation, or macOS update is needed.

No raw audio is recorded, uploaded, or stored. Short audio windows exist transiently in the worklet to derive fingerprints. Sensitivity, kit fingerprints, and up to 20 summaries use local storage. Exports contain aggregate measurements, settings, and timing-reference validity, not recordings or device IDs. GitHub Pages receives ordinary static-file requests. Processing runs locally once loaded; offline reload/install support is not shipped.
