import { PulseTracker } from './model/pulse.js?v=0.6.0';
import { trainSpectra } from './dsp/overlap.js?v=0.6.0';
import { isSpeakerClick } from './dsp/click-filter.js?v=0.6.0';
import { LatencyMeasurement, loadLatency, saveLatency, validLatency } from './model/latency.js?v=0.6.0';
import { AudioCapture, microphoneError } from './audio/capture.js?v=0.6.0';
import { Metronome } from './audio/metronome.js?v=0.6.0';
import { amplitudeToDb, relativeIntensity } from './dsp/onset-detector.js?v=0.6.0';
import { classifyHit, trainKit, INSTRUMENTS } from './dsp/classifier.js?v=0.6.0';
import { TimingReference, laneStats } from './model/timing.js?v=0.6.0';
import { loadKit, saveKit } from './model/kit.js?v=0.6.0';
import { Session, formatDuration } from './model/session.js?v=0.6.0';
import { readSensitivity, saveSensitivity, readHistory, saveSummary, clearHistory } from './model/storage.js?v=0.6.0';
import { TimingView } from './ui/timing-view.js?v=0.6.0';

const $ = id => document.getElementById(id);
const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
const displayInstruments = [...INSTRUMENTS, 'pad', 'unknown'];
const names = { kick: 'Bass drum', snare: 'Snare', hat: 'Hi-hat' };
const view = new TimingView(Object.fromEntries(displayInstruments.map(id => [id, $(`${id}-lane`)])));
let state = 'idle', session = null, lastSummary = null, frozenAudioTime = 0;
let level = 0, clipUntil = 0, lastHeartbeat = 0, renderAt = 0, recoveryUntil = 0;
let wakeLock = null, actionGeneration = 0, recent = [], unknownCount = 0;
let pulse = null, reference = null, metronome = null, kit = loadKit(), calibration = null, listenMode = 'play';
let practiceMode = 'kit', ignoredClicks = 0;
let sensitivity = readSensitivity();
let latency = loadLatency(), latencyMeasurement = null;
$('latency-ms').value = latency.ms;
const capture = new AudioCapture(onAudio, message => { void stop(message); });
$('sensitivity').value = sensitivity; $('sensitivity-value').value = sensitivity;
function showMessage(message) { text('message', message); $('message').hidden = !message; }
function setState(next) {
  state = next;
  text('status-text', { idle:'Stopped', starting:'Starting', listening:'Listening', stopping:'Stopping', stopped:'Stopped' }[state]);
  text('start-label', { idle:'Start', starting:'Cancel', listening:'Stop', stopping:'Stopping…', stopped:'Start' }[state]);
  $('start-stop').disabled = state === 'stopping';
  $('start-stop').classList.toggle('active', state === 'listening');
  $('start-stop').querySelector('.button-icon').textContent = state === 'listening' ? '■' : '●';
  $('calibrate-kit').disabled = ['starting', 'listening', 'stopping'].includes(state);
  $('practice-mode').disabled = ['starting', 'listening', 'stopping'].includes(state);
  for (const id of ['click-enabled', 'bpm', 'subdivision', 'label-mode', 'latency-ms']) $(id).disabled = !!calibration || listenMode === 'latency' && ['starting', 'listening', 'stopping'].includes(state);
  $('measure-latency').disabled = ['starting', 'listening', 'stopping'].includes(state);
  $('begin-latency').disabled = ['starting', 'listening', 'stopping'].includes(state);
  if (practiceMode === 'pad') $('label-mode').disabled = true;
}
function updateKitStatus() {
  text('kit-status', $('label-mode').value !== 'auto' ? 'Manual labels · single instrument' : kit ? kit.spectra ? 'Kit calibrated · experimental' : 'Recalibrate for simultaneous hits' : 'Kit not calibrated');
  text('calibrate-kit', kit ? 'Recalibrate kit' : 'Calibrate kit');
}
async function requestWakeLock(generation) {
  try {
    if (!navigator.wakeLock) return;
    const lock = await navigator.wakeLock.request('screen');
    if (generation !== actionGeneration || state !== 'listening') await lock.release(); else wakeLock = lock;
  } catch { /* Optional; capture stops when hidden. */ }
}
function recover(message) { text('recovery-status', message); recoveryUntil = performance.now() + 4000; }
function prepareReference() {
  metronome?.stop(); reference = null; pulse = null; recent = [];
  if (state === 'listening' && listenMode === 'play') capture.setMusicMix(!$('click-enabled').checked);
  if (state !== 'listening' || listenMode !== 'play') return;
  if (!$('click-enabled').checked) {
    pulse = new PulseTracker(Number($('subdivision').value));
    return;
  }
  const bpm = Number($('bpm').value), subdivision = Number($('subdivision').value);
  if (!Number.isFinite(bpm) || bpm < 40 || bpm > 240) { showMessage('Choose a BPM from 40 to 240.'); return; }
  reference = new TimingReference({ bpm, subdivision, epoch: capture.time + .25, latencyMs: latency.ms });
  metronome = new Metronome(capture.context, () => {
    if (state !== 'listening') return;
    session.metronomeGaps = (session.metronomeGaps ?? 0) + 1;
    prepareReference(); recover('Click recovered');
  });
  metronome.start(reference);
}
async function start(mode = 'play') {
  const generation = ++actionGeneration; listenMode = mode;
  if (mode !== 'latency') $('latency-calibration').hidden = true;
  showMessage(''); setState('starting');
  try {
    const settings = await capture.start(sensitivity, mode === 'latency' ? 'kit' : practiceMode, mode === 'play' && !$('click-enabled').checked);
    if (generation !== actionGeneration) return;
    session = new Session(settings.startedAt, settings, sensitivity);
    frozenAudioTime = settings.startedAt; level = 0; clipUntil = 0; unknownCount = 0; ignoredClicks = 0; recent = [];
    text('hit-count', '0'); text('intensity', '—'); $('summary').hidden = true;
    renderDiagnostics(settings); lastHeartbeat = performance.now();
    setState('listening'); prepareReference();
    if (mode === 'latency') {
      latencyMeasurement = new LatencyMeasurement(capture.time + 1);
      metronome = new Metronome(capture.context);
      for (const time of latencyMeasurement.times) metronome.schedule(time, true);
      text('latency-progress', 'Listening for 8 clicks…');
    }
    void requestWakeLock(generation);
  } catch (error) {
    if (generation !== actionGeneration) return;
    calibration = null; $('calibration').hidden = true;
    setState(session ? 'stopped' : 'idle'); showMessage(microphoneError(error));
  }
}
async function stop(reason = '') {
  if (state !== 'starting' && state !== 'listening') return;
  const wasListening = state === 'listening';
  actionGeneration++; latencyMeasurement = null; setState('stopping'); metronome?.stop(); metronome = null;
  if (wasListening && session && listenMode === 'play') {
    lastSummary = session.summary(reason || 'Stopped by drummer');
    frozenAudioTime = session.lastAudioTime;
    lastSummary.unclassifiedHits = unknownCount;
    lastSummary.labelMode = practiceMode === 'pad' ? 'pad' : $('label-mode').value;
    lastSummary.practiceMode = practiceMode; lastSummary.filteredClicks = ignoredClicks;
    lastSummary.metronomeGaps = session.metronomeGaps ?? 0;
    lastSummary.timing = reference ? { bpm: reference.bpm, subdivision: reference.subdivision,
      ...(reference.auto ? { source:reference.source, estimated:true } :
        { source:'click', latencyMs: latency.ms, latencySource: latency.source }),
      toleranceMs: Number($('tolerance').value), window: 'Last 32 hits per lane, up to 30 seconds; current reference only',
      lanes: Object.fromEntries(displayInstruments.map(id => [id, laneStats(laneEvents(id), Number($('tolerance').value))])) } : null;
    const saved = saveSummary(lastSummary);
    text('summary-title', reason ? 'Interrupted' : 'Last session');
    text('summary-text', `${lastSummary.detectedTransients} hits · ${formatDuration(lastSummary.duration)} · ${unknownCount} unclassified${lastSummary.clippedSamples ? ' · Clipping detected' : ''}`);
    text('storage-note', saved ? '' : 'Could not save. Export to keep this summary.'); $('storage-note').hidden = saved;
    if (!saved) showMessage('Session could not be saved. Export it from Details to keep it.');
    $('summary').hidden = false; renderHistory();
  }
  calibration = null; $('calibration').hidden = true;
  await capture.stop();
  if (wakeLock) { await wakeLock.release().catch(() => {}); wakeLock = null; }
  level = 0; setState(session ? 'stopped' : 'idle');
  if (reason) showMessage(reason);
}
function onAudio(data) {
  if (state !== 'listening' || !session) return;
  if (data.type === 'filtered-click') { ignoredClicks++; return; }
  if (data.type === 'hit') {
    text('intensity', String(Math.round(relativeIntensity(data.peak))));
    if (latencyMeasurement) { latencyMeasurement.add(data); return; }
    if (calibration) { collectCalibration(data); return; }
    if (!pulse && practiceMode === 'pad' && isSpeakerClick(data, reference)) { ignoredClicks++; return; }
    const mode = $('label-mode').value;
    const result = practiceMode === 'pad' ? { instruments:['pad'], reason:'single-source' } :
      mode === 'auto' ? classifyHit(data.features, kit, data.clipped, data.attackBands, data.spectrum) : { instruments:[mode], reason:'manual' };
    // Score against the previous prediction. The current stroke must not
    // pull its own timing error toward zero.
    let deviation = reference ? reference.deviation(data.time) : null;
    if (pulse) {
      const next = pulse.add(data.time, result.instruments, data.clipped);
      if (!next || !reference || next.source !== reference.source ||
          Math.abs(next.bpm / reference.bpm - 1) > .05) {
        for (const e of recent) e.deviation = null;
        deviation = null;
      }
      reference = next;
    }
    const timingReliable = !data.clipped && result.reason !== 'possible-overlap' && result.instruments[0] !== 'unknown';
    const event = { ...data, ...result, deviation, timingReliable };
    session.addHit(event);
    if (result.instruments[0] === 'unknown') unknownCount++;
    for (const instrument of result.instruments) recent.push({ ...event, instrument });
    trimRecent(data.time);
  } else if (data.type === 'levels') {
    session.addLevels(data); level = data.peak; lastHeartbeat = performance.now();
    if (data.clippedSamples) clipUntil = performance.now() + 2500;
  } else if (data.type === 'discontinuity') {
    session.recoveredGaps++;
    if (latencyMeasurement) {
      if (data.clockReset || !Number.isFinite(data.time) || data.time >= latencyMeasurement.times[0] - .1) { text('latency-progress', 'Input interrupted. Retry the measurement.'); void stop(); }
      return;
    }
    // Individual complete hits still share the same audio clock across a short gap.
    // Only the worklet's in-progress hit is discarded; avoid erasing a valid pocket.
    if (data.clockReset || !Number.isFinite(data.gapFrames) || data.gapFrames > session.settings.sampleRate * .1) {
      recent = []; prepareReference();
      if (calibration) {
        calibration.spectra[INSTRUMENTS[calibration.index]] = []; calibration.examples[INSTRUMENTS[calibration.index]] = []; calibration.lastTime = -Infinity; updateCalibration();
      }
      recover('Input recovered');
    } else recover('Input recovered');
  } else if (data.type === 'input-muted') {
    recent = [];
    if (pulse) prepareReference();
    if (latencyMeasurement) { text('latency-progress', 'Input muted. Retry the measurement.'); void stop(); return; }
    recover('Waiting for input…');
  } else if (data.type === 'input-resumed') { recover('Input resumed'); }
}
function trimRecent(now) { recent = recent.filter(e => e.time >= now - 30).slice(-256); }
function laneEvents(id) { return recent.filter(e => e.instrument === id).slice(-32); }
function updateCalibration() {
  if (!calibration) return;
  const id = INSTRUMENTS[calibration.index], count = calibration.examples[id].length;
  text('calibration-title', names[id]); text('calibration-progress', `${count} / 6`);
  text('calibration-prompt', count < 6 ? 'Play 6 isolated hits, one at a time.' : 'Captured. Continue when ready.');
  $('next-instrument').disabled = count < 6;
  text('next-instrument', calibration.index === 2 ? 'Check kit' : `Next: ${names[INSTRUMENTS[calibration.index + 1]]}`);
}
function collectCalibration(hit) {
  const id = INSTRUMENTS[calibration.index], examples = calibration.examples[id];
  if (examples.length >= 6 || hit.time - calibration.lastTime < .3 || !hit.features) return;
  // Keep usable clipped examples; held-out kit validation still decides whether
  // the sounds are separable. Clipping must not silently erase loud snares.
  calibration.lastTime = hit.time; examples.push(hit.features); calibration.spectra[id].push(hit.spectrum); updateCalibration();
  if (hit.clipped) text('calibration-prompt', 'Captured · input clipped');
}
$('calibrate-kit').addEventListener('click', () => {
  calibration = { index:0, spectra:{ kick:[], snare:[], hat:[] }, examples:{ kick:[], snare:[], hat:[] }, lastTime:-Infinity };
  $('calibration').hidden = false; updateCalibration(); void start('calibration');
});
$('cancel-calibration').addEventListener('click', () => { void stop(); });
$('next-instrument').addEventListener('click', async () => {
  if (!calibration || calibration.examples[INSTRUMENTS[calibration.index]].length < 6) return;
  if (calibration.index < 2) { calibration.index++; calibration.lastTime = capture.time; updateCalibration(); return; }
  const result = trainKit(calibration.examples);
  if (result.ok) result.profile.spectra = trainSpectra(calibration.spectra);
  await stop();
  if (result.ok) {
    kit = result.profile; const saved = saveKit(kit); $('label-mode').value = 'auto'; updateKitStatus();
    showMessage(saved ? '' : 'Kit ready for this visit. Browser storage could not save it.');
    recover('Kit check: 6 / 6 held-out hits matched');
  } else showMessage(`Kit check: ${result.matched} / 6 matched. Repeat calibration with isolated hits, or choose a manual single-instrument mode in Settings.`);
});
$('start-stop').addEventListener('click', () => {
  if (state === 'listening' || state === 'starting') void stop(); else if (state !== 'stopping') void start();
});
$('latency-ms').addEventListener('change', () => {
  const ms = Number($('latency-ms').value);
  if ($('latency-ms').value === '' || !validLatency(ms)) { $('latency-ms').value = latency.ms; showMessage('Latency must be between 0 and 350 ms.'); return; }
  latency = { ms, source:'manual' };
  const saved = saveLatency(latency, undefined, practiceMode);
  // Recalculate the visible window against the same click epoch; never shift the click.
  if (reference && !reference.auto) { reference.latencyMs = ms; for (const e of recent) e.deviation = reference.deviation(e.time); }
  showMessage(saved ? '' : 'Latency changed for this visit. Browser storage could not save it.');
});
$('measure-latency').addEventListener('click', () => {
  $('latency-calibration').hidden = false; text('latency-progress', '');
});
$('begin-latency').addEventListener('click', () => { void start('latency'); });
$('cancel-latency').addEventListener('click', () => { if (listenMode === 'latency') void stop(); $('latency-calibration').hidden = true; });
async function finishLatency() {
  const result = latencyMeasurement.result();
  await stop();
  if (!result.ok) { text('latency-progress', result.reason); return; }
  latency = { ms:result.ms, source:'measured', matched:result.matched, spreadMs:result.spreadMs };
  $('latency-ms').value = latency.ms;
  const saved = saveLatency(latency, undefined, practiceMode);
  text('latency-progress', `${latency.ms} ms applied · ${result.matched} clicks · spread ${result.spreadMs} ms${saved ? '' : ' · not saved'}`);
}
for (const id of ['click-enabled', 'bpm', 'subdivision']) $(id).addEventListener('change', () => { showMessage(''); prepareReference(); });
$('label-mode').addEventListener('change', () => { recent = []; if (pulse) prepareReference(); updateKitStatus(); });
$('tolerance').addEventListener('change', () => { const n = Number($('tolerance').value); $('tolerance').value = Number.isFinite(n) ? Math.min(50, Math.max(5, n)) : 20; });
$('sensitivity').addEventListener('input', event => {
  sensitivity = Number(event.target.value); $('sensitivity-value').value = sensitivity;
  capture.setSensitivity(sensitivity); if (state === 'listening') session.setSensitivity(sensitivity); saveSensitivity(sensitivity);
});
function renderDiagnostics(settings) {
  const flag = v => v === null ? 'Not reported' : v ? 'On' : 'Off';
  const pairs = [['Processing sample rate', `${settings.sampleRate.toLocaleString()} Hz`], ['Automatic gain control', flag(settings.autoGainControl)],
    ['Echo cancellation', flag(settings.echoCancellation)], ['Noise suppression', flag(settings.noiseSuppression)]];
  $('diagnostics').replaceChildren();
  for (const [label, value] of pairs) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value; $('diagnostics').append(dt, dd); }
}
function renderHistory() {
  const history = readHistory(); text('history-count', String(history.length)); $('history').replaceChildren();
  for (const item of history) {
    const row = document.createElement('div'), date = document.createElement('span'), info = document.createElement('span'); row.className = 'history-row';
    date.textContent = new Date(item.date).toLocaleString(undefined, { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
    info.textContent = `${item.detectedTransients} hits · ${formatDuration(item.duration)}`; row.append(date, info); $('history').append(row);
  }
  if (!history.length) text('history', 'No sessions.'); $('clear-history').hidden = !history.length;
}
$('clear-history').addEventListener('click', () => { if (clearHistory()) renderHistory(); else showMessage('Browser storage could not be cleared.'); });
$('export').addEventListener('click', () => {
  if (!lastSummary) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lastSummary, null, 2)], { type:'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = `prestin-session-${lastSummary.date.replace(/[:.]/g, '-')}.json`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) void stop('Session stopped when Safari left the foreground.'); });
window.addEventListener('pagehide', () => { void stop(); });
function render(now) {
  requestAnimationFrame(render);
  if (now - renderAt < 1000 / 30 || document.hidden) return; renderAt = now;
  const listening = state === 'listening', audioTime = listening ? capture.time : frozenAudioTime;
  if (listening) trimRecent(audioTime);
  if (listening && pulse) {
    pulse.expire(audioTime);
    reference = pulse.reference;
  }
  $('unknown-row').hidden = practiceMode === 'pad' || !recent.some(e => e.instrument === 'unknown');
  if (listening && latencyMeasurement && audioTime > latencyMeasurement.end) void finishLatency();
  const tolerance = Number($('tolerance').value) || 20;
  view.draw(recent, { now:audioTime, reference, tolerance });
  text('duration', formatDuration(session ? Math.max(0, audioTime - session.startedAt) : 0));
  text('hit-count', String(session?.count ?? 0)); text('unknown-count', `${unknownCount} unclassified`);
  const range = reference ? Math.round(Math.min(120, reference.step * 500)) : 0;
  text('axis-left', reference ? `Ahead · −${range} ms` : 'Recent hits'); text('axis-center', reference ? `Center ±${tolerance} ms` : ''); text('axis-right', reference ? `+${range} ms · Behind` : 'Now');
  const auto = !$('click-enabled').checked;
  $('click-tempo').hidden = auto;
  $('click-latency').hidden = auto;
  $('auto-tempo').hidden = !auto;
  text('auto-tempo', reference?.auto ? `≈${Math.round(reference.bpm)} BPM` : 'Auto BPM');
  text('reference-label', auto ? (reference?.auto ? (reference.source === 'kick/hat' ?
    'Relative to kick + hi-hat' : 'Relative to your playing') : listening && pulse ?
    'Finding pulse…' : 'Tempo from playing') : reference ? `${latency.ms} ms · ${latency.source}` : 'Click on · start to measure');
  for (const id of displayInstruments) {
    const events = laneEvents(id), stats = reference ? laneStats(events, tolerance) : null;
    let label = events.length ? `${events.length} hits` : '—';
    if (stats?.count >= 4) {
      const center = Math.abs(stats.median) <= tolerance ? 'Centered' : `${Math.round(Math.abs(stats.median))} ms ${stats.median < 0 ? 'ahead' : 'behind'}`;
      label = `${center} · spread ${Math.round(stats.spread)} ms`;
    }
    text(`${id}-stats`, label);
  }
  const db = amplitudeToDb(level);
  $('meter-fill').style.width = `${Math.max(0, Math.min(100, (db + 60) / 60 * 100))}%`;
  $('input-meter').setAttribute('aria-valuenow', String(Math.round(Math.min(0, Math.max(-60, db)))));
  text('input-value', listening ? db <= -100 ? 'No input signal' : `${db.toFixed(0)} dBFS` : '—');
  const clipping = listening && now < clipUntil;
  $('input-meter').classList.toggle('clipping', clipping); text('clip-status', clipping ? 'Input clipping · hollow hits, intensity limited' : '');
  if (now > recoveryUntil) text('recovery-status', '');
  if (listening && now - lastHeartbeat > 5000) void stop('No microphone input for 5 seconds. Check the audio route and try again.');
}
$('practice-mode').addEventListener('change', () => {
  practiceMode = $('practice-mode').value; recent = []; reference = null; pulse = null;
  latency = loadLatency(undefined, practiceMode); $('latency-ms').value = latency.ms;
  $('headphone-latency').hidden = practiceMode === 'pad';
  $('latency-calibration').hidden = true;
  $('pad-note').hidden = practiceMode !== 'pad';
  for (const id of INSTRUMENTS) $(`${id}-row`).hidden = practiceMode === 'pad';
  $('unknown-count').hidden = practiceMode === 'pad';
  $('pad-row').hidden = practiceMode !== 'pad'; $('kit-controls').hidden = practiceMode === 'pad';
  $('unknown-row').hidden = true; text('click-route', practiceMode === 'pad' ? '· speaker' : '· headphones');
  $('click-enabled').checked = practiceMode === 'pad';
  setState(state); updateKitStatus();
});
updateKitStatus(); renderHistory(); requestAnimationFrame(render);
