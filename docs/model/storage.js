const HISTORY_KEY = 'prestin.history.v1';
const SENSITIVITY_KEY = 'prestin.sensitivity.v1';
export function readSensitivity(storage) {
  try {
    storage ??= globalThis.localStorage;
    const raw = storage.getItem(SENSITIVITY_KEY);
    const value = Number(raw);
    return raw !== null && Number.isFinite(value) && value >= 0 && value <= 100 ? value : 55;
  } catch { return 55; }
}
export function saveSensitivity(value, storage) {
  try {
    storage ??= globalThis.localStorage; storage.setItem(SENSITIVITY_KEY, String(value)); return true; } catch { return false; }
}
export function readHistory(storage) {
  try {
    storage ??= globalThis.localStorage;
    const data = JSON.parse(storage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(data) ? data.filter((s) => s && typeof s.date === 'string' && Number.isFinite(Date.parse(s.date)) &&
      Number.isFinite(s.duration) && s.duration >= 0 && Number.isInteger(s.detectedTransients) && s.detectedTransients >= 0).slice(0, 20) : [];
  } catch { return []; }
}
export function saveSummary(summary, storage) {
  try {
    storage ??= globalThis.localStorage; storage.setItem(HISTORY_KEY, JSON.stringify([summary, ...readHistory(storage)].slice(0, 20))); return true; }
  catch { return false; }
}
export function clearHistory(storage) {
  try {
    storage ??= globalThis.localStorage; storage.removeItem(HISTORY_KEY); return true; } catch { return false; }
}
