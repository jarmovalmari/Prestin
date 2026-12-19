import { AudioCapture, microphoneError } from './audio/capture.js';
import { amplitudeToDb, relativeIntensity } from './dsp/onset-detector.js';
import { Session, formatDuration } from './model/session.js';
import { readSensitivity, saveSensitivity, readHistory, saveSummary, clearHistory } from './model/storage.js';
import { Timeline } from './ui/timeline.js';

const $ = (id) => document.getElementById(id);
const timeline = new Timeline($('timeline'));
let state = 'idle', session = null, lastSummary = null, frozenTime = 0;
let level = 0, clipUntil = 0, lastHeartbeat = 0, renderAt = 0, displayedCount = -1;
let wakeLock = null, actionGeneration = 0;
const capture = new AudioCapture(onAudio, (message) => { void stop(message); });
let sensitivity = readSensitivity();
$('sensitivity').value = sensitivity;
$('sensitivity-value').value = sensitivity;

function showMessage(text) { $('message').textContent = text; $('message').hidden = !text; }
function setState(next) {
  state = next;
  $('status').classList.toggle('listening', state === 'listening');
  $('status-text').textContent = { idle:'Ready when you are', starting:'Waiting for microphone…', listening:'Listening to your kit', stopping:'Finishing session…', stopped:'Session stopped' }[state];
  $('start-label').textContent = { idle:'Start listening', starting:'Cancel', listening:'Stop session', stopping:'Stopping…', stopped:'Start new session' }[state];
  $('start-stop').disabled = state === 'stopping';
  $('start-stop').classList.toggle('active', state === 'listening');
  $('start-stop').querySelector('.button-icon').textContent = state === 'listening' ? '■' : '●';
}
async function requestWakeLock(generation) {
  try {
    if (!navigator.wakeLock) return;
    const lock = await navigator.wakeLock.request('screen');
    if (generation !== actionGeneration || state !== 'listening') await lock.release();
    else wakeLock = lock;
  } catch { /* Optional convenience. The UI always tells users to keep the screen awake. */ }
}
async function start() {
  const generation = ++actionGeneration;
  showMessage('');
  setState('starting');
  try {
    const settings = await capture.start(sensitivity);
    if (generation !== actionGeneration) return;
    session = new Session(settings.startedAt, settings, sensitivity);
    frozenTime = 0; level = 0; clipUntil = 0;
    $('hit-count').textContent = '0'; displayedCount = 0;
    $('intensity').textContent = '—';
    $('summary').hidden = true;
    $('empty-state').hidden = true;
    $('session-label').textContent = 'LIVE SESSION';
    $('action-hint').textContent = 'Play naturally. Keep Safari visible and your screen unlocked.';
    renderDiagnostics(settings);
    lastHeartbeat = performance.now();
    setState('listening');
    void requestWakeLock(generation);
  } catch (error) {
    if (generation !== actionGeneration) return;
    setState(session ? 'stopped' : 'idle');
    showMessage(microphoneError(error));
  }
}
async function stop(reason = '') {
  if (state !== 'starting' && state !== 'listening') return;
  const wasListening = state === 'listening';
  actionGeneration++;
  setState('stopping');
  if (wasListening && session) {
    lastSummary = session.summary(reason || 'Stopped by drummer');
    frozenTime = lastSummary.duration;
    const saved = saveSummary(lastSummary);
    $('summary-title').textContent = reason ? 'Session interrupted' : 'Session complete';
    $('summary-text').textContent = `${lastSummary.detectedTransients} detected transients in ${formatDuration(lastSummary.duration)}. ${lastSummary.clippedSamples ? 'Clipping was detected; move the phone farther from the kit next time.' : 'No near-full-scale samples were detected.'}`;
    $('storage-note').textContent = saved ? 'Summary saved on this device. No audio was recorded.' : 'Browser storage is unavailable or full. Export this summary to keep it.';
    $('summary').hidden = false;
    renderHistory();
  }
  await capture.stop();
  if (wakeLock) { await wakeLock.release().catch(() => {}); wakeLock = null; }
  level = 0;
  $('session-label').textContent = 'PRACTICE SESSION';
  $('action-hint').textContent = 'Microphone off. Start a new session whenever you’re ready.';
  setState(session ? 'stopped' : 'idle');
  if (reason) showMessage(reason);
}
function onAudio(data) {
  if (state !== 'listening' || !session) return;
  if (data.type === 'hit') {
    session.addHit(data);
    $('intensity').textContent = Math.round(relativeIntensity(data.peak)).toString();
  } else if (data.type === 'levels') {
    session.addLevels(data);
    level = data.peak;
    lastHeartbeat = performance.now();
    if (data.clippedSamples) clipUntil = performance.now() + 2500;
  } else if (data.type === 'discontinuity') {
    void stop('The audio stream skipped samples. Start a new session to keep timing measurements continuous.');
  }
}
$('start-stop').addEventListener('click', () => {
  if (state === 'listening' || state === 'starting') void stop();
  else if (state !== 'stopping') void start();
});
$('sensitivity').addEventListener('input', (event) => {
  sensitivity = Number(event.target.value);
  $('sensitivity-value').value = sensitivity;
  capture.setSensitivity(sensitivity);
  if (state === 'listening') session.setSensitivity(sensitivity);
  saveSensitivity(sensitivity);
});
function renderDiagnostics(settings) {
  const flag = (value) => value === null ? 'Not reported by browser' : value ? 'On' : 'Off';
  const pairs = [ ['Processing sample rate', `${settings.sampleRate.toLocaleString()} Hz`],
    ['Input sample rate', settings.inputSampleRate ? `${settings.inputSampleRate.toLocaleString()} Hz` : 'Not reported by browser'],
    ['Automatic gain control', flag(settings.autoGainControl)], ['Echo cancellation', flag(settings.echoCancellation)],
    ['Noise suppression', flag(settings.noiseSuppression)], ['Input / visual latency', 'Not measured'] ];
  $('diagnostics').replaceChildren();
  for (const [label, value] of pairs) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; dd.textContent = value; $('diagnostics').append(dt, dd);
  }
}
function renderHistory() {
  const history = readHistory();
  $('history-count').textContent = `${history.length} saved on this device`;
  $('history').replaceChildren();
  for (const item of history) {
    const row = document.createElement('div'), date = document.createElement('span'), info = document.createElement('span');
    row.className = 'history-row'; date.textContent = new Date(item.date).toLocaleString(undefined, { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
    info.textContent = `${item.detectedTransients} hits · ${formatDuration(item.duration)}`;
    row.append(date, info); $('history').append(row);
  }
  if (!history.length) $('history').textContent = 'Your completed sessions will appear here.';
  $('clear-history').hidden = !history.length;
}
$('clear-history').addEventListener('click', () => {
  if (clearHistory()) { renderHistory(); $('storage-note').textContent = 'Saved session history cleared. The latest summary remains available to export until you leave this page.'; }
  else showMessage('Browser storage could not be cleared. Try removing this website’s data in Safari settings.');
});
$('export').addEventListener('click', () => {
  if (!lastSummary) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lastSummary, null, 2)], { type:'application/json' }));
  const link = document.createElement('a'); link.href = url;
  link.download = `prestin-session-${lastSummary.date.replace(/[:.]/g, '-')}.json`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void stop('Session stopped when Safari left the foreground. Return here and start again.');
});
window.addEventListener('pagehide', () => { void stop(); });
function render(now) {
  requestAnimationFrame(render);
  // 30 fps is plenty for a live timeline and reduces battery/GPU load.
  if (now - renderAt < 1000 / 30 || document.hidden) return;
  renderAt = now;
  const listening = state === 'listening';
  const time = listening ? Math.max(0, capture.time - session.startedAt) : frozenTime;
  timeline.draw(session?.events ?? [], time, listening);
  $('duration').textContent = formatDuration(time);
  if (session && session.count !== displayedCount) {
    $('hit-count').textContent = session.count.toLocaleString(); displayedCount = session.count;
  }
  const db = amplitudeToDb(level);
  $('meter-fill').style.width = `${Math.max(0, (db + 60) / 60 * 100)}%`;
  $('input-meter').setAttribute('aria-valuenow', String(Math.round(Math.min(0, Math.max(-60, db)))));
  $('input-value').textContent = listening ? (db <= -100 ? 'No input signal' : `${db.toFixed(0)} dBFS peak`) : 'Not listening';
  const clipping = listening && now < clipUntil;
  $('input-meter').classList.toggle('clipping', clipping);
  $('clip-status').classList.toggle('clipping', clipping);
  const clipText = clipping ? 'Clipping — move phone farther away' : 'Keep the loudest hits below clipping';
  if ($('clip-status').textContent !== clipText) $('clip-status').textContent = clipText;
  if (listening) {
    session.trim(time);
    if (now - lastHeartbeat > 2500) void stop('No audio is arriving from the microphone. Check the audio route and start again.');
  }
}
renderHistory();
requestAnimationFrame(render);
