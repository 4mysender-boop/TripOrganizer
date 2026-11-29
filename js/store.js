// Шар даних. На claude.ai дані живуть у спільній базі сторінки (db) і оновлюються наживо для всієї команди.
// Локально (без claude.ai) — у localStorage вашого браузера, з прикладом даних, щоб було з чим працювати.
import { SAMPLE } from './sample.js';

export const COLLECTIONS = ['people', 'tickets', 'cars', 'hotels', 'rooms', 'food', 'culture_acts'];
// Окремі документи meta/<назва>: поїздка (спільна заявка), заявка культурного блоку, критерії пошуку готелю, налаштування харчування.
export const META = ['trip', 'culture', 'hsearch', 'dining'];
export const state = { ...Object.fromEntries(META.map(m => [m, {}])), ...Object.fromEntries(COLLECTIONS.map(c => [c, []])) };
export const info = { mode: 'loading', canWrite: true, canAdmin: false, error: '' };

const subs = new Set();
export const onChange = fn => subs.add(fn);
const emit = () => subs.forEach(fn => fn());

let db = null;
const LS = 'triporganizer-local-v3';

function loadLocal() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(LS)); } catch { }
  data ??= structuredClone(SAMPLE);
  Object.assign(state, data);
  info.mode = 'local';
  emit();
}
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch { } }

export async function init() {
  for (let i = 0; i < 15 && !window.claude; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.claude) return loadLocal();
  try { db = await window.claude.use('db'); } catch { db = null; }
  if (!db) return loadLocal();
  try {
    const user = await window.claude.use('user');
    const w = await user?.can?.('data.write');
    info.canWrite = w !== false;
    info.canAdmin = !!(await user?.canEdit?.());
  } catch { }
  info.mode = 'loading';
  let pending = COLLECTIONS.length + META.length;
  const timer = setTimeout(() => { if (info.mode === 'loading') { info.mode = 'slow'; emit(); } }, 10000);
  const done = snap => {
    if (!snap.metadata.fromCache && --pending <= 0 && info.mode !== 'live') { clearTimeout(timer); info.mode = 'live'; }
    emit();
  };
  const fail = e => { clearTimeout(timer); info.mode = 'error'; info.error = e?.code || ''; emit(); };
  COLLECTIONS.forEach(c => db.collection(c).onSnapshot(snap => {
    state[c] = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    done(snap);
  }, fail));
  META.forEach(m => db.doc('meta/' + m).onSnapshot(snap => { state[m] = snap.exists ? { ...snap.data() } : {}; done(snap); }, fail));
}

async function write(fn, localFn) {
  if (!db) { localFn(); saveLocal(); emit(); return true; }
  try { await fn(); return true; }
  catch (e) {
    if (e?.code === 'invalid_argument') { info.canWrite = false; emit(); }
    else if (e?.code === 'unavailable') { await new Promise(r => setTimeout(r, 600 + Math.random() * 600)); try { await fn(); return true; } catch { } }
    info.error = e?.code === 'quota_exceeded' ? 'База переповнена — видаліть зайві записи' : 'Не вдалося зберегти';
    emit(); return false;
  }
}

/** Зберегти запис (створить, якщо id новий). */
export function save(coll, item) {
  const { id, ...body } = item;
  return write(() => db.collection(coll).doc(id).set(body), () => {
    const list = state[coll], i = list.findIndex(x => x.id === id);
    if (i >= 0) list[i] = item; else list.push(item);
  });
}
/** Видалити запис. */
export function remove(coll, id) {
  return write(() => db.collection(coll).doc(id).delete(), () => { state[coll] = state[coll].filter(x => x.id !== id); });
}
/** Зберегти документ meta/<name> (trip, culture, hsearch). */
export function saveMeta(name, data) {
  return write(() => db.doc('meta/' + name).set(data), () => { state[name] = data; });
}
export const saveTrip = trip => saveMeta('trip', trip);
