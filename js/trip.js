// Поїздка — спільна заявка (event_id) для всіх розділів. Розділи беруть з неї місце, дати й кількість людей.
// Якщо в розділі вписати своє значення, воно позначається як «своє» (own[група] = true) і більше не
// змінюється разом із поїздкою, доки не натиснути «Як у поїздці».
import { esc, num } from './util.js';

export function tripInfo(s) {
  const t = s.trip || {};
  const days = t.start && t.end ? Math.max(1, Math.round((new Date(t.end) - new Date(t.start)) / 864e5) + 1) : 0;
  return { country: t.country || '', region: t.region || '', city: (t.city || '').trim(), start: t.start || '', end: t.end || '', days, people: s.people.length };
}

/**
 * Значення розділу з урахуванням зв'язку з поїздкою.
 * links: { група: [поля] }; stored — збережений документ розділу; fromTrip — значення з поїздки.
 */
export function linked(stored, links, fromTrip) {
  const own = stored?.own || {}, out = {};
  const empty = v => v == null || v === '' || v === 0;
  // поки в поїздці поле порожнє (наприклад, місто ще не вказане), показуємо збережене в розділі значення
  for (const [g, keys] of Object.entries(links)) for (const k of keys) out[k] = own[g] ? (stored[k] ?? fromTrip[k]) : (empty(fromTrip[k]) ? (stored?.[k] ?? fromTrip[k]) : fromTrip[k]);
  return { values: out, own };
}

/** Позначає групи «своїми», якщо в чернетці змінено їхні поля; дописує решту полів групи поточними значеннями. */
export function markOwn(stored, draft, links, current) {
  const own = { ...(stored?.own || {}) }, v = { ...stored, ...draft };
  for (const k of Object.keys(draft)) {
    const g = Object.keys(links).find(x => links[x].includes(k));
    if (g && !own[g]) { own[g] = true; for (const kk of links[g]) if (!(kk in draft)) v[kk] = current[kk]; }
  }
  v.own = own;
  return v;
}

/** Рядок-підказка: що взято з поїздки, що вписано вручну, і кнопки «Як у поїздці». */
export function linkNote(own, groups, attr) {
  const mine = groups.filter(([g]) => own[g]), fromTrip = groups.filter(([g]) => !own[g]);
  return `<p class="linknote">${fromTrip.length ? `<span>З налаштувань поїздки: ${fromTrip.map(([, l]) => l).join(', ')}.</span>` : ''}${mine.map(([g, l, val]) => ` <span>${l}: своє (${esc(val)}) <button class="link" ${attr}="${g}" data-write>Як у поїздці</button></span>`).join('')}</p>`;
}
export const numOr = (v, d) => num(v) || d;
