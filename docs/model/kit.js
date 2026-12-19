import { validProfile } from '../dsp/classifier.js?v=0.2.0';
const KEY = 'prestin.kit.v1';
export function loadKit(storage) {
  try { storage ??= globalThis.localStorage; const kit = JSON.parse(storage.getItem(KEY)); return validProfile(kit) ? kit : null; }
  catch { return null; }
}
export function saveKit(profile, storage) {
  try { if (!validProfile(profile)) return false; storage ??= globalThis.localStorage; storage.setItem(KEY, JSON.stringify(profile)); return true; }
  catch { return false; }
}
