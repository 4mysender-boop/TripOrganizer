// Похідні дані: хто має квиток, хто в якому авто, скільки витрачає кожен.
import { num, esc } from './util.js';

export function derive(s) {
  const P = id => s.people.find(p => p.id === id);
  const pname = id => P(id)?.name || '—';
  const occ = cid => {
    const car = s.cars.find(c => c.id === cid);
    const ids = s.people.filter(p => p.car === cid).map(p => p.id);
    return car && ids.includes(car.driver) ? [car.driver, ...ids.filter(i => i !== car.driver)] : ids;
  };
  const has = {
    t: id => s.tickets.some(t => (t.pax || []).includes(id)),
    c: id => { const p = P(id); return !!p?.car && s.cars.some(c => c.id === p.car); },
    h: id => s.hotels.some(h => (h.guests || []).includes(id))
  };
  const chips = ids => (ids || []).filter(P).map(id => `<span class="chip">${esc(pname(id))}</span>`).join('');
  function costs() {
    const c = {};
    s.people.forEach(p => c[p.id] = { t: 0, c: 0, h: 0, f: 0, p: 0, sum: 0 });
    const add = (ids, k, v) => (ids || []).forEach(id => c[id] && (c[id][k] += v));
    s.tickets.forEach(t => add(t.pax, 't', num(t.price)));
    s.cars.forEach(car => { const o = occ(car.id); add(o, 'c', o.length ? num(car.fuel) / o.length : 0); });
    s.hotels.forEach(h => { const g = (h.guests || []).filter(P); add(g, 'h', g.length ? num(h.price) / g.length : 0); });
    s.food.forEach(m => add(m.guests, 'f', num(m.cost)));
    s.program.forEach(e => add(e.guests, 'p', num(e.price)));
    for (const k in c) c[k].sum = c[k].t + c[k].c + c[k].h + c[k].f + c[k].p;
    return c;
  }
  return { P, pname, occ, has, chips, costs };
}
