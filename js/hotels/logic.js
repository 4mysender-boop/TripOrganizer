// Логіка готелів. Перенесено з двох блоків:
//  • «hotel-picker» — підбір і ранжування (pickRoom, rank, explain);
//  • «hotel-rooming» — розселення й перевірка (allocate, validate).
// Чисті функції без DOM.
import { num, nights } from '../util.js';

export const KEYS = [['wifi', 'Wi‑Fi'], ['clean', 'Чистота'], ['quiet', 'Тиша'], ['work', 'Робоче місце'], ['loc', 'Розташування']];
export const MODES = {
  balance: { label: 'Баланс', hint: 'усе потроху', w: { rating: 50, reviews: 35, price: 15 } },
  work: { label: 'Для роботи', hint: 'Wi‑Fi, тиша, стіл', w: { rating: 25, reviews: 65, price: 10 } },
  budget: { label: 'Економ', hint: 'дешевше — краще', w: { rating: 25, reviews: 20, price: 55 } },
  best: { label: 'Найкращий', hint: 'рейтинг понад усе', w: { rating: 75, reviews: 20, price: 5 } }
};
export const SORTS = { score: 'За балом', distance: 'За відстанню', rating: 'За рейтингом', price: 'За ціною' };
export const HSTATUS = ['Варіант', 'Обрано', 'Заброньовано', 'Оплачено'];
const BAYES_M = 50, PENALTY = 10;

export const isStay = h => h.status && h.status !== 'Варіант';
export const ratingWord = r => r >= 9 ? 'Чудово' : r >= 8 ? 'Дуже добре' : r >= 7 ? 'Добре' : r ? 'Непогано' : 'Без оцінки';
export const gk = p => p?.gender === 'Чоловік' ? 'ч' : p?.gender === 'Жінка' ? 'ж' : '?';
export const yes = v => v === true || v === 'Так';

export function roomTypes(h) {
  return (Array.isArray(h.rooms) ? h.rooms : []).map(r => ({
    type: String(r.type || 'Номер'), capacity: Math.max(1, Math.round(num(r.capacity)) || 1), price: num(r.price),
    available: r.available === '' || r.available == null ? null : Math.max(0, Math.round(num(r.available)))
  }));
}
export const roomsNeeded = (group, per) => Math.ceil(Math.max(1, group) / Math.max(1, per));

/** Найдешевший тип номера, що вміщує perRoom людей і має достатньо вільних номерів. */
export function pickRoom(h, c) {
  const need = roomsNeeded(c.group, c.perRoom);
  const fit = roomTypes(h).filter(r => r.capacity >= c.perRoom && r.available != null && r.available >= need && (!c.maxPrice || r.price <= c.maxPrice))
    .sort((a, b) => a.price - b.price || a.capacity - b.capacity);
  return fit[0] ? { ...fit[0], count: need } : null;
}
const bayes = (r, v, mean) => (v / (v + BAYES_M)) * r + (BAYES_M / (v + BAYES_M)) * mean;
const quality = h => { const v = KEYS.map(([k]) => h[k]).filter(x => x !== '' && x != null).map(num); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };

/** Пошук: фільтри, бал 0–100, сортування. Невідповідні — внизу з причиною. */
export function search(hotels, c) {
  const list = hotels.filter(h => !c.city.trim() || `${h.city || ''} ${h.address || ''}`.toLowerCase().includes(c.city.trim().toLowerCase())).map(h => {
    const why = [], rating = num(h.rating), dist = h.distance_km === '' || h.distance_km == null ? null : num(h.distance_km);
    if (c.minRating && rating < c.minRating) why.push(`рейтинг ${rating || '—'} < ${c.minRating}`);
    if (c.maxDist && dist != null && dist > c.maxDist) why.push(`далі ${c.maxDist} км`);
    if (yes(c.parking) && h.parking === 'Ні') why.push('немає паркінгу');
    const room = pickRoom(h, c);
    if (!room) why.push(`немає ${roomsNeeded(c.group, c.perRoom)} вільних номерів на ${c.perRoom} ос.${c.maxPrice ? ' в межах бюджету' : ''}`);
    return { hotel: h, room, why, rating, dist, reviews: Math.round(num(h.reviews)), q: quality(h) };
  });
  const ok = list.filter(x => !x.why.length);
  const mean = ok.length ? ok.reduce((s, x) => s + x.rating, 0) / ok.length : 0;
  const prices = ok.map(x => x.room.price), pMin = Math.min(...prices), pMax = Math.max(...prices);
  const w = (MODES[c.mode] || MODES.balance).w, wSum = w.rating + w.reviews + w.price;
  for (const x of list) {
    if (x.why.length) { x.score = 0; continue; }
    x.bayes = bayes(x.rating, x.reviews, mean);
    const ps = pMax === pMin ? 1 : 1 - (x.room.price - pMin) / (pMax - pMin);
    x.penalty = (x.hotel.complaints || '').trim() ? PENALTY : 0;
    x.score = Math.max(0, (x.bayes * 10 * w.rating + x.q * 10 * w.reviews + ps * 100 * w.price) / wSum - x.penalty);
  }
  const far = x => x.dist ?? 1e9;
  const by = { score: (a, b) => b.score - a.score, distance: (a, b) => far(a) - far(b) || b.rating - a.rating, rating: (a, b) => b.rating - a.rating || far(a) - far(b), price: (a, b) => a.room.price - b.room.price }[c.sort] || ((a, b) => b.score - a.score);
  return ok.sort(by).concat(list.filter(x => x.why.length));
}

export function explain(x, perRoom) {
  const h = x.hotel, out = [], v = k => h[k] === '' || h[k] == null ? null : num(h[k]);
  if (x.reviews < BAYES_M && x.bayes) out.push([`лише ${x.reviews} відгуків — рейтинг скориговано до ${x.bayes.toFixed(1)}`, 'warn']);
  if (v('wifi') >= 9) out.push(['швидкий Wi‑Fi', 'good']);
  if (v('work') >= 9) out.push(['є де працювати', 'good']);
  if (v('quiet') >= 9) out.push(['тихо', 'good']);
  if (v('clean') >= 9.3) out.push(['дуже чисто', 'good']);
  if (v('loc') >= 9.5) out.push(['у самому центрі', 'good']);
  if (v('quiet') != null && v('quiet') < 7) out.push(['буває гучно', 'warn']);
  if (v('work') != null && v('work') < 6.5) out.push(['незручно працювати', 'warn']);
  if ((h.complaints || '').trim()) out.push([`свіжі скарги: ${h.complaints}`, 'warn']);
  if (x.room && x.room.capacity > perRoom) out.push([`запас місця: ${x.room.capacity} ліжка`, '']);
  return out;
}

/**
 * Автоматичне розселення в один готель (алгоритм із rooming.ps1, Add-HotelRooms):
 * окремо чоловіки й жінки, бажані сусіди поруч, «окремий номер» — сам.
 * used — номери, вже зайняті в цьому готелі (щоб не перевищити квоту вільних).
 */
export function allocate(people, hotel, maxPer, used = []) {
  const stock = roomTypes(hotel).filter(t => t.available != null).map(t => ({ ...t, left: t.available - used.filter(r => r.type === t.type).length }));
  const pick = size => {
    const free = stock.filter(t => t.left > 0);
    return free.filter(t => t.capacity >= size).sort((a, b) => a.capacity - b.capacity || a.price - b.price)[0]
      || free.sort((a, b) => b.capacity - a.capacity || a.price - b.price)[0];
  };
  const rooms = [], left = [];
  const place = (ids, t) => { t.left--; rooms.push({ type: t.type, capacity: t.capacity, price: t.price, occupants: ids }); };
  const shared = people.filter(p => !yes(p.single)), solo = people.filter(p => yes(p.single));
  for (const g of ['ч', 'ж', '?']) {
    const all = shared.filter(p => gk(p) === g);
    const group = all.filter(p => p.roommate).concat(all.filter(p => !p.roommate)), queue = [];
    for (const p of group) {
      if (queue.includes(p)) continue;
      queue.push(p);
      const mate = group.find(m => m.id === p.roommate);
      if (mate && !queue.includes(mate)) queue.push(mate);
    }
    while (queue.length) {
      const size = Math.min(maxPer, queue.length), t = pick(size);
      if (!t) { left.push(...queue); break; }
      const take = Math.min(size, t.capacity);
      place(queue.splice(0, take).map(p => p.id), t);
    }
  }
  for (const p of solo) { const t = pick(1); if (t) place([p.id], t); else left.push(p); }
  return { rooms, left };
}

/** Перевірка розселення в готелі (Test-Plan із rooming.ps1). */
export function validate(s, hotel, maxPer) {
  const errors = [], warnings = [], rooms = s.rooms.filter(r => r.hotel === hotel.id), seen = {};
  const P = id => s.people.find(p => p.id === id), name = id => P(id)?.name || '—';
  rooms.forEach((r, i) => {
    const occ = (r.occupants || []).filter(P), tag = `Номер ${i + 1}`;
    if (occ.length > num(r.capacity)) errors.push(`${tag}: ${occ.length} людей у номері на ${num(r.capacity)}`);
    else if (occ.length > maxPer) warnings.push(`${tag}: більше ніж ${maxPer} в номері`);
    occ.forEach(id => { if (seen[id]) errors.push(`${name(id)} заселений(а) двічі`); seen[id] = true; });
    const g = new Set(occ.map(id => gk(P(id))));
    if (g.has('?') && occ.length > 1) warnings.push(`${tag}: не в усіх вказана стать`);
    else if (g.size > 1) warnings.push(`${tag}: змішане заселення`);
    if (occ.length > 1 && occ.some(id => yes(P(id).single))) warnings.push(`${tag}: тут людина, яка просила окремий номер`);
  });
  for (const t of roomTypes(hotel)) {
    const n = rooms.filter(r => r.type === t.type).length;
    if (t.available != null && n > t.available) errors.push(`${t.type}: зайнято ${n}, вільних лише ${t.available}`);
  }
  for (const p of s.people) {
    if (!p.roommate || !seen[p.id] || !seen[p.roommate]) continue;
    if (!rooms.some(r => (r.occupants || []).includes(p.id) && r.occupants.includes(p.roommate))) warnings.push(`${p.name}: не разом із бажаним сусідом (${name(p.roommate)})`);
  }
  const out = s.people.filter(p => !seen[p.id]);
  if (out.length) warnings.push('Без місця: ' + out.map(p => p.name).join(', '));
  return { errors, warnings };
}

export const stayNights = h => nights(h.checkin, h.checkout) || 1;
