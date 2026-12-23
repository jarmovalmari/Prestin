# Real-kit iPhone field test

## v0.3 priority checks

- Refresh the live app. Confirm there is no Set center button and Latency starts at 71 ms on a fresh visit.
- Play six isolated bass hits during kit calibration. Each strike should advance once even while the shell rings. Then test fast doubles and softer strokes after loud hits; report misses as well as extras.
- With wired headphones and the click on, compare 71 ms to a manually adjusted value. Increasing it should move the distribution earlier, decreasing it later. The click itself should not shift. Reload to check persistence.
- Open Settings & details → Headphone latency → Measure. Hold one headphone beside the active microphone and play test clicks in quiet. Repeat three times on the same route; note values and reported spread. Test cancellation and an intentionally noisy run: the previous value must survive failure.
- Confirm which microphone Safari uses when headphones are connected. Keep that route for practice. A loopback value includes acoustic travel and click-detection bias; compare bass, snare, and hat placement rather than assuming physical accuracy from the number.
- Start/stop repeatedly; brief startup gaps should recover. If interrupted during latency measurement, retry that measurement instead of accepting an uncertain number.

## v0.4 priority checks

- Kit: recalibrate, then play kick alone, hat alone, and a normal beat. Watch for bass tail duplicates and hats mislabeled as bass. Unclassified hits should appear instead of disappearing.
- Loud snare: clipped hits must remain visible as hollow dots without stopping the session. They should not contribute a precise timing grade. If useful, move the phone farther away; a web gain slider cannot repair already-clipped input.
- Pad: choose Practice pad. Hear the click from the phone speaker without headphones. Leave the pad silent for ten seconds; the click alone should not increase the hit count. Then strike exactly on, slightly before, and slightly after the click; compare counts.
- Try moderate and lower speaker volumes. Record room, pad, phone placement, and whether Safari reports echo cancellation on. Very soft pad strokes next to a loud click may still be missed.
- Check that pad latency edits do not change the stored kit/headphone correction and that stop releases the microphone in either mode.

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

## 0.5 simultaneous detection

Recalibrate using isolated hits and select Auto. Play ten kicks alone at different strengths and check for phantom snare dots. Try kick + snare, kick + hat, snare + hat and all three. Check each lane, including soft hats under accents. Note clipping and the phone position if a lane disappears or an extra lane lights up.
