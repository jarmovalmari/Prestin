# Real-kit iPhone field test

## v0.2 priority checks

- Start and stop at least ten times. Normal startup should no longer fail with a skipped-samples message. Note any remaining error text and whether input ever stays absent for five seconds.
- Calibrate six isolated bass-drum hits, then snare, then hi-hat. Check whether the small held-out check passes. Retry at different intensities, phone positions, and input gain conditions.
- Enable Click through headphones, select BPM/grid, play at least eight steady recognized hits and Set center. Deliberately move a single instrument ahead/behind and check its lane. Spread should widen for inconsistent placement.
- Confirm that the center does not silently move to follow drift. Recenter, BPM/grid changes and long input gaps intentionally reset the reference.
- Compare auto labels with what you actually played, especially simultaneous kick/hat and snare/hat. Record wrong labels and unclassified hits separately. For timing practice while recognition is unreliable, use an explicitly manual single-instrument mode.
- Setting a personal center does not prove absolute beat alignment or calibrate hardware latency. Do not use the reported milliseconds as validated physical timing accuracy.


This checklist is intentionally manual: there is no attached iPhone or acoustic kit in the development environment. Desktop mobile emulation cannot verify Safari's physical audio route or Spotify/Apple Music coexistence.

## Basic detection (about five minutes)

- Note iPhone model, iOS version, room, headphones if any, microphone position/distance, and sensitivity.
- Open https://jarmovalmari.github.io/Prestin/ in Safari. Start and allow the microphone.
- Stay quiet for ten seconds. Note any false hits and input level.
- Play ten isolated hits per instrument, leaving roughly a second between strikes. Try kick, snare, closed hat, and a ringing cymbal.
- Repeat softly, then loudly. Count misses and double detections. Do not interpret the count as instrument recognition.
- Play a natural groove, some close doubles/flams, and simultaneous kick + hat and snare + hat. Note where events merge or cymbal decay creates extras.
- If clipping appears, move the phone away. Do not simply lower detection sensitivity: it does not change microphone gain.
- Stop. Confirm the microphone indicator clears and time stops. Open Details to view or export the summary.

## Permissions and interruptions

- Deny permission once and verify the guidance; allow it in website settings and retry.
- Start/stop several times; ensure no stale hits carry into the next session.
- Leave Safari or lock the phone. The session should stop, not silently resume as continuous.
- Return, start again, and verify normal input. Test a phone call or headphone disconnect if convenient.

## Headphone music compatibility (unverified)

1. Start music in Spotify, Apple Music, or another app through headphones. Return to Safari and start Prestin.
2. Note whether playback stops, ducks, changes quality, or changes route.
3. With the phone near the kit and headphone microphone farther away, check which input responds. Bluetooth/wired headphone microphones can be selected by the OS. The web app cannot reliably force the built-in microphone.
4. Play acoustic drums and verify visible hits. Prestin has no access to the song or its timing.
5. Stop Prestin and verify music behavior restores. Record device/iOS/headphone type and exact steps with any problem.

Do not treat passing on one device/route as a platform-wide guarantee. Background music means the music app is in the background while Prestin remains visible; Prestin itself stops when hidden.

## Longer run

After short tests pass, play or leave capture running for 60 minutes. Watch battery/temperature, UI responsiveness, missed updates, false detections, and audio route changes. Export the end summary. A synthetic one-hour session-data test does not prove real-time DSP endurance on an iPhone.

## Reporting

Send the exported JSON and brief observations through your usual channel or a GitHub issue. Do not upload private audio without intentionally consenting to that recording and sharing. Useful report format:

- Device / iOS / Safari:
- Phone position and room:
- Headphones and music app, if tested:
- Sensitivity and reported audio settings:
- Isolated hit counts (played / detected):
- Misses, extra hits, overlap, clipping:
- Start/stop and music route behavior:
- Session length / any failure:
