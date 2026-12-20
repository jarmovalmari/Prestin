# PRESTIN — Product vision and development brief

Founder brief supplied on 19 December 2026. This document preserves the product requirements; it does not claim that all requirements are implemented. The current delivery boundary is v0.4 in README.md.

## Your role

Act as the lead software engineer, audio DSP specialist and product designer for Prestin. Take ownership of implementation, testing, documentation and repository maintenance.

GitHub repository: https://github.com/jarmovalmari/Prestin

The founder is a drummer who will test the application on a real acoustic drum kit using an iPhone. Minimize the founder's involvement in manual coding, file management and deployment.

## 1. Product vision

Prestin is a real-time acoustic drum analysis and practice companion that makes the invisible details of drumming visible.

The core experience should be extremely simple:

**Open the app. Start playing. See your groove.**

Prestin listens to an acoustic drum kit through the smartphone's built-in microphone and provides meaningful, real-time visual feedback.

It is not primarily a metronome, drum lesson application, rhythm game or electronic drum module. It is a visual mirror for drummers who want to understand and improve their playing.

It should help beginners and experienced professional drummers alike.

## 2. Core product principles

- No additional hardware required.
- No prescribed exercises required.
- Real-time visual feedback.
- Minimal setup and friction.
- Precision and reliability are more important than feature quantity.
- Support natural musical expression rather than forcing everything onto a rigid grid.
- Analyze how the drummer plays, not dictate what they should play.
- Perform audio analysis locally on the device.
- No mandatory accounts, subscriptions or cloud services for the prototype.
- Never present unreliable measurements as precise facts.

## 3. Platform strategy

Start with a functional web application optimized for iPhone Safari.

The web prototype allows rapid development, easy distribution and feedback from other drummers.

The eventual goal is a native iOS application, followed potentially by Android, to maximize audio precision, reliability and control.

The founder currently does not want to update macOS or install Xcode.

Use GitHub Pages for HTTPS hosting. Avoid unnecessary hosting services and backend infrastructure.

## 4. Core functionality

### Real-time drum hit detection

Capture microphone audio continuously during practice sessions.

Detect individual acoustic drum strikes and record:

- Onset timestamp.
- Relative intensity.
- Probable instrument.
- Classification confidence.
- Relevant timing measurements.
Distinguish between actual new strikes, resonance, sustained cymbal sounds and background noise.
Support adjustable detection sensitivity and clipping warnings.
Initially focus on:
- Bass drum.
- Snare drum.
- Hi-hat.
Eventually expand to:
- Open and closed hi-hat.
- Ride cymbal.
- Crash cymbals.
- Rack toms.
- Floor toms.
- Rimshots.
- Cross-stick.
- Ghost notes.
Explore frequency characteristics, transient shapes, spectral features, decay characteristics and machine learning where appropriate.
Do not assume frequency alone is sufficient.
Simultaneous hits are a critical technical challenge. The system should eventually support multiple instrument labels for overlapping strikes.
Allow the drummer to teach Prestin the sound of their individual drum kit.
Example calibration process:
1. Select bass drum.
2. Play several isolated hits at different intensities.
3. Analyze and store acoustic characteristics.
4. Repeat for snare, hi-hat and other instruments.
5. Test recognition accuracy.
Save calibration locally.
Calibration should eventually be optional rather than mandatory, with a generic recognition model available by default.
Create a continuously scrolling timeline of the drummer's playing.
Each recognized instrument should have its own horizontal lane.
Display:
- Individual strikes.
- Relative hit intensity.
- Timing relationships.
- Beat and subdivision grid when appropriate.
- Early and late hits when a valid timing reference exists.
The visualization should feel immediate, smooth and musically intuitive.
Estimate BPM during free playing.
Eventually provide:
- Current BPM.
- Average BPM.
- Tempo drift.
- Tempo stability.
- Rushing and dragging tendencies.
- Tempo history.
Account for subdivisions, syncopation, half-time and double-time ambiguity.
Display uncertainty when the musical pulse cannot be reliably determined.
Include a built-in metronome that can be enabled or disabled.
Support:
- Adjustable BPM.
- Time signatures.
- Subdivisions.
- Accents.
- Headphone playback.
When the metronome is active, compare detected strikes with the expected beat or subdivision.
Use audio-clock scheduling rather than ordinary UI timers for metronome accuracy.
The drummer should be able to listen to Spotify, Apple Music or another music application through headphones while Prestin independently listens to the acoustic drum kit.
IMPORTANT:
- No Spotify integration is required.
- Do not analyze Spotify audio.
- Do not access Spotify APIs.
- Do not attempt to identify the song.
- Prestin simply analyzes the drummer's acoustic playing.
Test whether iPhone Safari allows simultaneous microphone capture and background music playback without interrupting playback or changing the microphone route.
Without an external timing reference, Prestin cannot determine whether the drummer is early or late relative to the song itself. It can still analyze internal timing relationships, tempo and consistency.
The drummer should be able to select a particular aspect of playing to concentrate on without being forced to play a prescribed exercise.
Examples:
- Bass drum precision.
- Snare placement.
- Hi-hat consistency.
- Whole-kit timing.
- Consistency between limbs.
Display timing deviations in milliseconds when a valid reference exists.
Allow intentional placement ahead of or behind the beat.
Example:
- Instrument: Snare.
- Target: 15 ms behind the beat.
- Tolerance: ±5 ms.
Visualize whether each strike falls within the desired pocket.
Do not automatically classify intentional laid-back playing as incorrect.
The goal is intentional and repeatable microtiming.
Allow the drummer to practice maintaining consistent intensity on a selected instrument.
Examples:
- Even snare backbeats.
- Consistent hi-hat strokes.
- Balanced bass drum hits.
- Consistent double strokes.
Display individual hit intensities and variation over time.
Allow the drummer to establish a target intensity by playing sample hits.
Allow the drummer to practice playing quietly without gradually increasing intensity.
Support:
- Relative intensity ceilings.
- Target intensity ranges.
- Visual feedback when intensity exceeds the target.
- Intensity drift over time.
- Quiet playing endurance.
- Ghost note control.
- Accent consistency.
- Dynamic balance between instruments.
- Crescendo and decrescendo.
- Swing consistency.
- Fill timing.
- Double stroke consistency.
- Groove consistency.
- Limb independence.
- Endurance.
Design Prestin as professional music software with the simplicity of a modern fitness application.
Visual direction:
- Premium.
- Minimal.
- Dark interface.
- Clean typography.
- Large, readable numerical displays.
- Restrained use of color.
- Smooth real-time visualizations.
- Comfortable viewing from behind a drum kit.
- Mobile-first responsive design.
Use consistent instrument colors, for example:
- Bass drum: blue.
- Snare: amber.
- Hi-hat: green.
The main screen should eventually include:
- Prestin wordmark.
- Listening status.
- Large live BPM display.
- Scrolling instrument timeline.
- Timing or dynamics feedback.
- Focus selection.
- Optional metronome controls.
- Start/stop session controls.
- Kit calibration access.
Avoid unnecessary menus, clutter, gamification and distracting animations.
Prioritize information that is useful while actively playing.
For the web prototype, consider:
- HTML.
- CSS.
- JavaScript or TypeScript.
- Web Audio API.
- AudioWorklet for real-time processing.
- Canvas for efficient visualization.
- Local storage or IndexedDB for settings and calibration.
- GitHub Pages for deployment.
Keep the architecture modular so that the audio analysis algorithms can eventually be transferred to native iOS.
Separate:
- Audio capture.
- Signal processing.
- Onset detection.
- Instrument classification.
- Tempo analysis.
- Timing analysis.
- Dynamics analysis.
- Visualization.
- Session management.
- Calibration.
Avoid unnecessary dependencies.
Use audio sample positions and the audio clock for timestamps wherever possible. Do not use UI rendering times as hit timestamps.
Distinguish between measurement accuracy and visual feedback latency.
Investigate disabling automatic gain control, echo cancellation and noise suppression where supported.
Detect and report microphone clipping.
Relative intensity is not equivalent to calibrated sound pressure level or physical strike force. Account for microphone placement, gain changes and overlapping sounds.
These are aspirational targets, not verified capabilities:
- Audio sample rate around 48 kHz where supported.
- Timing measurement error below 5 ms after calibration.
- Basic hit visualization latency below 50 ms.
- Isolated instrument recognition above 95%.
- Simultaneous instrument recognition above 90%.
- Continuous operation for at least 60 minutes.
- Offline-capable analysis.
- No external microphone required.
Establish meaningful testing methods before claiming these targets have been achieved.
The most significant technical risks are simultaneous instrument recognition, ghost note detection, loud acoustic environments, microphone clipping, audio routing and background music compatibility.
Implement:
- Real microphone access.
- Start and stop listening.
- Reliable basic onset detection.
- Real-time scrolling hit visualization.
- Relative intensity visualization.
- Adjustable sensitivity.
- Microphone input level monitoring.
- Clipping warnings.
- Hit count.
- Session duration.
- Mobile-friendly interface.
- Useful microphone permission error messages.
This must be a genuinely functional application, not a simulated dashboard.
Do not fake BPM, recognition results, timing accuracy or statistics.
Implement personalized kit calibration and initial kick, snare and hi-hat classification.
Test isolated and simultaneous strikes.
Implement BPM estimation, tempo stability and an optional metronome.
Implement instrument-specific timing analysis, intentional timing offsets and target tolerances.
Implement intensity consistency, quiet playing and personalized dynamics targets.
Implement useful session summaries, local session history and a streamlined experience for other drummers testing the application.
Evaluate native iOS development using Swift, SwiftUI, AVAudioEngine, Accelerate and Core ML.
Consider a shared high-performance audio engine for eventual Android support.
Maintain the GitHub repository directly through the available development environment.
- Inspect the repository before making changes.
- Create and maintain the application files.
- Write clean, maintainable code.
- Include automated tests for signal processing where practical.
- Test using synthetic audio signals as well as real recordings when available.
- Document important technical decisions.
- Maintain a README and changelog.
- Commit meaningful changes.
- Use the available GitHub integration to publish changes or create pull requests.
- Configure automatic GitHub Pages deployment where permissions allow.
- Keep manual steps for the founder to a minimum.
- Explain any required repository settings or authorization steps clearly.
Maintain this product brief in the repository as PRODUCT_VISION.md and create an AGENTS.md file containing relevant development instructions.
The expected GitHub Pages URL is:
[https://jarmovalmari.github.io/Prestin/](https://jarmovalmari.github.io/Prestin/)
Verify deployment rather than assuming it is working.
Begin development now.
First inspect the repository and available environment.
Then build, test and prepare Prestin v0.1 for deployment.
Prioritize actual microphone functionality, onset detection and responsive live visualization over advanced features.
Make reasonable implementation decisions independently. Do not ask the founder unnecessary technical questions.
If permissions prevent committing, publishing or configuring GitHub Pages, explain exactly what action is required.
At the end, provide:
- What was implemented.
- What was tested.
- Known limitations.
- Deployment status and URL.
- Clear instructions for testing on an iPhone with a real acoustic drum kit.
- Recommended next development steps.
The ultimate goal is to create an exceptionally useful, precise and intuitive practice companion for acoustic drummers.

## Founder refinement — 19 December 2026

Keep the practice interface extremely minimal. Remove marketing taglines, introductory copy, idle greetings, and routine instructional cards. Focus attention on the live playing visualization and essential controls. Secondary history and explanations should stay out of the main practice view.


## Founder refinement — instrument timing view

The practice view must make placement understandable while playing: hi-hat on top, snare in the middle, bass drum on the bottom. Show individual hits and their grouping around a timing center, with a distribution that makes consistency and ahead/behind tendencies visible. A generic amplitude line chart does not satisfy this use case. Fix repeated startup failures caused by skipped-sample messages; recover from normal startup gaps without repeated Start attempts.

## Founder refinement — bass attacks and latency, 20 December 2026

Suppress repeated bass-drum detections from low-frequency oscillation and decay while retaining fresh attacks. Remove Set center entirely. Start latency correction at the founder's 71 ms wired-headphone iPhone value and allow direct manual adjustment. Offer measurement using app clicks played through headphones held next to the active microphone. Preserve the minimal instrument-lane view and distinguish a supplied preset from a measured route delay.

## Founder refinement — full beats and practice pad, 20 December 2026

Hi-hat and snare strikes must remain visible during a full beat, including loud/clipped snare strikes. Improve bass-tail double-trigger rejection without suppressing other instruments. Add a separate single-source practice-pad mode with an audible speaker metronome and no required headphones. Clipping is a signal limitation to manage honestly, not a reason to silently hide all loud strikes.
