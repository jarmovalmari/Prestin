# Prestin

**Open the app. Start playing. See your groove.**

A microphone-powered acoustic drum practice mirror, starting with iPhone Safari. No account, audio upload, or extra hardware.

**App:** https://jarmovalmari.github.io/Prestin/

## v0.1

- Real microphone capture with AudioWorklet processing.
- Sample-position transient timestamps and a continuously scrolling eight-second timeline.
- Relative intensity, live microphone peak level, and near-full-scale/clipping warnings.
- Adjustable sensitivity, detected transient count, and session duration.
- Start, cancel, stop, permission errors, interruption handling, and microphone release.
- On-device settings and up to 20 session summaries; JSON summary export.
- Responsive dark interface, accessible controls, and optional screen wake lock where supported.
- No runtime dependencies or build step. Static HTTPS hosting through GitHub Pages.

This is an experimental **broadband transient detector**, not yet an instrument recognizer. All hits share one unclassified lane. There is no BPM, metronome, calibration, beat grid, or timing score in v0.1. Those are subsequent product phases, not simulated dashboard values.

## Try it on an iPhone

1. Open the app link directly in Safari and keep it visible with the screen unlocked.
2. Put the phone on a stable surface clear of sticks and vibrating drum hardware. Begin roughly 1–2 metres from the kit; adjust for the room and input level.
3. Tap **Start**, then allow microphone access.
4. Play ten separate kick hits, ten snare hits, and ten closed hi-hat hits, pausing between groups. Check whether each strike produces one mark. The app does not label instruments yet.
5. Play softly and loudly. If it misses strikes, increase sensitivity. If cymbal ringing creates extra marks, decrease it. Move the phone away if the clipping warning appears.
6. Play a natural groove, then tap **Stop**. Export the summary if you want to share measurements; no audio is included.

For a useful first report, note iPhone model, iOS version, phone position, sensitivity, missed/extra hits, clipping, and whether starting the microphone interrupted headphone music. See [the field test checklist](documentation/IPHONE_TEST.md).

If access is denied: Safari website settings → Microphone → Allow, then retry. If input is unavailable, close calling/recording apps and disconnect external audio devices before trying again. Starting capture may change audio routing; verify the phone microphone remains the input. This cannot be guaranteed from the web app.

The practice screen is intentionally minimal. Session history, summary export, and audio diagnostics are under **Details**.

## Measurement limits

- Events are sound transients, not verified drum strikes. Voices, stick clicks, resonance, and room sounds can trigger them.
- Overlapping strikes may merge. The detector has a 55 ms retrigger guard; very close flams and rolls may merge, and ghost notes may be missed.
- Intensity is the peak of an approximately 12 ms window mapped from −60 to 0 dBFS onto 0–100. It is neither strike force nor calibrated sound pressure level. Device gain, placement, clipping, and overlap affect it.
- Clipping warnings detect samples at or above 0.985 full scale. Analog clipping or limiting below that level may be invisible.
- Sample timestamps describe the captured audio stream. Input latency and physical onset error are uncalibrated. No <5 ms measurement or <50 ms visualization claim is made.
- Automatic gain control, echo cancellation, and noise suppression are requested off where exposed; the browser may ignore those preferences. Reported settings appear under **Details**.
- Capture stops when Safari leaves the foreground, the input mutes/ends, the audio context stops, or the worklet stalls. This avoids silently presenting interrupted sessions as continuous.
- Spotify/Apple Music headphone coexistence, input routing, actual iPhone endurance, and real-kit detection accuracy require physical testing. Prestin never accesses music apps and cannot assess timing relative to a song.
- Processing needs no network after assets load. Offline reload/install support is not shipped in v0.1.

## Development

Node.js 22+ for tooling and tests. The shipped app requires no Node server.

```sh
npm test
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/Prestin/` on the same computer. Phone testing uses the deployed HTTPS link; a plain HTTP LAN URL cannot normally request microphone access.

`docs/` is the canonical static application. `tests/` exercises DSP and data/lifecycle behavior with Node's built-in test runner. `scripts/check.mjs` validates JavaScript syntax and local asset references. See [architecture](documentation/ARCHITECTURE.md), [testing](documentation/TESTING.md), and [roadmap](documentation/ROADMAP.md).

## Deployment

GitHub Pages publishes `main` → `/docs` automatically using GitHub's built-in Pages workflow. The app uses relative module and asset URLs to work under `/Prestin/`.

For maintenance: run checks, commit, push `main`, inspect the Pages build, then verify the HTTPS page plus its imported scripts. The repository owner needs Pages administration access for initial setup. The branch-based deployment avoids requiring custom workflow-write scope on an existing token.

See [deployment status](documentation/DEPLOYMENT.md) for the latest verified release. Do not infer deployment success from a push alone.

## Privacy

No raw audio is recorded, uploaded, or stored. Microphone samples are processed transiently in memory. Up to 20 summaries and sensitivity settings use browser local storage. Clearing saved sessions removes summary history. Exports contain measurements and non-identifying audio settings, not device IDs or audio. Browser hosting still makes ordinary requests for static files to GitHub Pages.
