# Verified v0.1 deployment

**Live:** https://jarmovalmari.github.io/Prestin/

Verified on 19 December 2026:

- Source release commit: `234738a95cae7dc2aca6fec66d20ad9f52873178`.
- GitHub Pages built-in deployment [50478861767](https://github.com/jarmovalmari/Prestin/actions/runs/50478861767) completed successfully.
- Pages publishes `main` → `/docs`; HTTPS is enforced. Future pushes deploy automatically.
- Homepage returned HTTP 200.
- All ten published HTML, CSS, SVG and JavaScript files returned HTTP 200 and matched the local source byte for byte, including the AudioWorklet and its DSP import.
- The public URL opened successfully in the in-app browser with the expected Prestin controls and initial zero/unknown measurements.
- No extra hosting account, paid service, Xcode installation, or founder repository-setting step was required.

The local test fixture and technical documents are outside docs/ and are not part of the hosted app. The initial workflow reports a GitHub-managed Node action deprecation annotation, but all build and deployment jobs succeeded; this is not an application runtime dependency.

Deployment verification does not validate physical microphone behavior. iPhone Safari routing, music coexistence, real-kit accuracy, latency and long-session endurance remain field tests. See IPHONE_TEST.md and TESTING.md.

For subsequent releases, run `npm test` and `npm run check`, push the tested source, wait for the Pages deployment, then check the live page and imported assets. Do not equate push success with a verified release.
