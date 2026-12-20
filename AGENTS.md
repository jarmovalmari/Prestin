# Working on Prestin

Read PRODUCT_VISION.md and README.md before implementation. The founder should test drumming, not manage tooling.

- Maintain the existing repository; inspect status and diffs before changing it. Never overwrite unrelated work.
- Prioritize reliable microphone capture, honest uncertainty, and real-device validation over feature quantity.
- No fabricated hits, classifications, confidence, BPM, or timing statistics in the production interface.
- Audio stays on the device. No raw recordings, cloud analysis, accounts, trackers, music integrations, or backend without a separate product decision.
- Use sample positions and the audio clock for measurements. Rendering clocks may animate the interface but must not timestamp detected hits.
- Keep pure DSP in docs/dsp, capture in docs/audio, session/storage in docs/model, visualization in docs/ui. Keep future classification, tempo, timing, dynamics, and calibration independently testable.
- Avoid dependencies. Do not introduce Xcode or macOS upgrade requirements for the web prototype.
- Never describe relative microphone level as calibrated SPL or strike force.
- Include an unknown classification and overlapping-source evaluation before shipping instrument labels. Never derive confidence from an arbitrary score and present it as a probability.
- Run `npm test` and `npm run check` for relevant changes; add signal fixtures and tests for DSP changes. Use deterministic synthetic inputs and, when consented recordings exist, labeled real kit recordings.
- Test browser capture/lifecycle changes with real browser APIs. Desktop/browser emulation does not prove iPhone routing, latency, or endurance.
- Update README.md, CHANGELOG.md, and documentation/TESTING.md with meaningful changes and limits. Keep PRODUCT_VISION.md as the product source of truth.
- Commit meaningful changes. Publish with the repository owner's existing authorization, use GitHub Pages, and verify deployment status and actual HTTPS assets before reporting success.
- GitHub Pages serves docs/ on main with the built-in branch deployment. Only browser assets belong in docs/. Technical documentation belongs in documentation/. No custom workflow or workflow token scope is required for the initial setup.
- Never commit credentials, private user audio, browser profiles, node_modules, or test screenshots into the source repository.

- Keep the main screen focused on instrument timing. Never center from playing or silently hide drift. Use explicit latency correction (71 ms preset, manual, or measured); report its source. Click loopback is not proof of physical drum-onset accuracy.
- Regress empty startup quanta and short input gaps before shipping audio changes. Brief gaps must not terminate capture. Long gaps invalidate affected timing, and sustained missing input must remain visible.
- Version the entire changed browser import graph (including worklets) and stylesheet URL on release to avoid stale cached scripts.

- Keep clipped and unclassified detections visible; distinguish them from reliable timing statistics. Never claim software can restore microphone saturation.
- Pad mode must test clicks alone and pad strikes on/near a speaker click. Do not blanket-mute the beat. Keep its echo-processing and manual latency separate from the kit/headphone route.
