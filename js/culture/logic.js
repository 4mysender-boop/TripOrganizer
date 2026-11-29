// Логіка блоку «Культурно-масова програма» (автор блоку — Valentyn, див. docs/blocks/kultprogram/SPEC.md).
// Правила 1–7 зі специфікації перенесено без змін: perHead, problems, schedule, auto.
// Харчування до блоку не входить.
import { num } from '../util.js';
import { tripInfo, linked } from '../trip.js';

export const CATS = { museum: 'Музеї', tour: 'Екскурсії', exhibit: 'Виставки', lecture: 'Лекції', theatre: 'Театр і музика', craft: 'Майстер-класи' };
export const LANGS = { uk: 'укр', en: 'англ' };
export const catalog = { locs: [], acts: [], ready: false, error: '' };
export const norm = s => String(s || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/^(г\.|м\.)\s*/, '');

let loading = null;
export function loadCatalog() {
  return loading ??= fetch('data/culture-catalog.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
    catalog.locs = (j.locations || []).map(l => ({ ...l, aliases: (l.aliases || []).map(norm).concat(norm(l.city)) }));
    catalog.acts = (j.activities || []).filter(a => a.is_active !== false).map(a => ({
      id: 'cat-' + a.id, source: 'catalog', city: a.location_id, cat: a.category_id, name: a.name, d: a.description || '',
      dur: num(a.duration_hours) || 1, price: num(a.price_per_person_uah), group: num(a.price_per_group_uah), max: num(a.max_group_size) || 30, lang: a.languages || ['uk']
    }));
  }).catch(() => { catalog.error = 'Каталог не завантажився — доступні лише свої варіанти й пошук через Claude.'; })
    .finally(() => { catalog.ready = true; });
}
export const locOf = city => { const c = norm(city); return c ? catalog.locs.find(l => l.aliases.includes(c)) || null : null; };

/** Заявка блоку. Дати й кількість людей за замовчуванням беруться з поїздки (вона ж — спільна заявка, event_id). */
/** Поля заявки, що за замовчуванням беруться з поїздки, згруповані так, як їх можна «відв'язати». */
export const LINKS = { place: ['country', 'region', 'city'], dates: ['start', 'days'], people: ['people'] };
export function fromTrip(s) {
  const t = tripInfo(s), loc = locOf(t.city);
  return { country: t.country || loc?.country_name || 'Україна', region: t.region || loc?.region || '', city: t.city, start: t.start, days: t.days || 3, people: t.people || 10 };
}
export function brief(s, draft = {}) {
  const c = s.culture || {}, { values, own } = linked(c, LINKS, fromTrip(s));
  const b = { budget: 1500, hours: 4, lang: 'any', cats: ['museum', 'tour', 'lecture'], sel: [], pin: {}, ...c, ...values, ...draft, own };
  b.days = Math.min(14, Math.max(1, Math.round(num(b.days)) || 1));
  b.people = Math.max(1, Math.round(num(b.people)) || 1);
  b.budget = num(b.budget); b.hours = Math.max(1, num(b.hours) || 1);
  b.cats = Array.isArray(b.cats) ? b.cats : []; b.sel = Array.isArray(b.sel) ? b.sel : []; b.pin = b.pin || {};
  return b;
}
const fromDb = a => ({ ...a, dur: num(a.dur) || 1, price: num(a.price), group: num(a.group), max: Math.max(1, num(a.max) || 30), lang: Array.isArray(a.lang) && a.lang.length ? a.lang : ['uk'] });
export const allActs = s => catalog.acts.concat((s.culture_acts || []).map(fromDb));
export const inPlace = (a, b) => a.source === 'catalog' ? a.city === locOf(b.city)?.id : a.place === norm(b.city);
export const placeActs = (s, b) => allActs(s).filter(a => inPlace(a, b));

// Правило 1
export const perHead = (a, people) => a.price + a.group / people;
// Правило 2
export function problems(a, b) {
  const r = [];
  if (b.people > a.max) r.push(`група більша за ${a.max} ос.`);
  if (b.lang !== 'any' && !a.lang.includes(b.lang)) r.push('немає потрібної мови');
  if (perHead(a, b.people) > b.budget) r.push('дорожче за бюджет');
  return r;
}
// Правило 4
export function schedule(s, b) {
  const acts = allActs(s);
  const items = b.sel.map(id => acts.find(a => a.id === id)).filter(a => a && inPlace(a, b));
  const days = Array.from({ length: b.days }, () => ({ used: 0, items: [] })), over = [], free = [];
  items.forEach(a => { const p = b.pin[a.id]; if (p != null && p < b.days) { days[p].items.push(a); days[p].used += a.dur + 0.5; } else free.push(a); });
  free.forEach(a => { const d = days.find(d => d.used + a.dur <= b.hours); if (d) { d.items.push(a); d.used += a.dur + 0.5; } else over.push(a); });
  return { items, days, over };
}
// Правило 5
export function auto(s, b) {
  const pool = placeActs(s, b).filter(a => (!b.cats.length || b.cats.includes(a.cat)) && !problems(a, b).length).sort((x, y) => perHead(x, b.people) - perHead(y, b.people));
  const sel = [], used = new Set(), cap = b.hours * b.days; let cost = 0, time = 0;
  for (const pass of [0, 1]) for (const a of pool) {
    if (sel.includes(a.id) || (pass === 0 && used.has(a.cat))) continue;
    const c = perHead(a, b.people);
    if (cost + c <= b.budget && time + a.dur + 0.5 <= cap) { sel.push(a.id); used.add(a.cat); cost += c; time += a.dur + 0.5; }
  }
  return sel;
}
// Правило 6
export const budgetState = (ph, budget) => ph <= 0.9 * (budget || 1) ? 'ok' : ph <= (budget || 1) ? 'edge' : 'over';
export const perPersonTotal = s => { const b = brief(s); return schedule(s, b).items.reduce((x, a) => x + perHead(a, b.people), 0); };
const pad = n => String(n).padStart(2, '0');
export const dayDate = (b, i) => { if (!b.start) return ''; const d = new Date(b.start + 'T12:00'); if (isNaN(d)) return ''; d.setDate(d.getDate() + i); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const hhmm = t => `${pad(Math.floor(t))}:${t % 1 ? '30' : '00'}`;
/** Пункти програми з датою й часом початку (день починається о 10:00, між пунктами 30 хв). */
export function timed(s) {
  const b = brief(s), { days } = schedule(s, b), out = [];
  days.forEach((d, i) => { let t = 10; d.items.forEach(a => { out.push({ ...a, date: dayDate(b, i), time: hhmm(t), day: i }); t += a.dur + 0.5; }); });
  return out;
}
