// Похідні дані для всіх розділів: хто має квиток, місце в авто й номер; витрати кожного.
import { num, esc } from './util.js';
import * as H from './hotels/logic.js';
import * as K from './culture/logic.js';

export function derive(s) {
  const P = id => s.people.find(p => p.id === id);
  const pname = id => P(id)?.name || '—';
  const occ = cid => {
    const car = s.cars.find(c => c.id === cid);
    const ids = s.people.filter(p => p.car === cid).map(p => p.id);
    return car && ids.includes(car.driver) ? [car.driver, ...ids.filter(i => i !== car.driver)] : ids;
  };
  const stays = s.hotels.filter(H.isStay);
  const roomOf = (hid, pid) => s.rooms.find(r => r.hotel === hid && (r.occupants || []).includes(pid));
  const has = {
    t: id => s.tickets.some(t => (t.pax || []).includes(id)),
    c: id => { const p = P(id); return !!p?.car && s.cars.some(c => c.id === p.car); },
    // поселений = має номер у кожному обраному / заброньованому готелі
    h: id => stays.length > 0 && stays.every(h => roomOf(h.id, id))
  };
  const chips = ids => (ids || []).filter(P).map(id => `<span class="chip">${esc(pname(id))}</span>`).join('');
  function costs() {
    const c = {};
    s.people.forEach(p => c[p.id] = { t: 0, c: 0, h: 0, f: 0, k: 0, sum: 0 });
    const add = (ids, k, v) => (ids || []).forEach(id => c[id] && (c[id][k] += v));
    s.tickets.forEach(t => add(t.pax, 't', num(t.price)));
    s.cars.forEach(car => { const o = occ(car.id); add(o, 'c', o.length ? num(car.fuel) / o.length : 0); });
    s.rooms.forEach(r => {
      const h = s.hotels.find(x => x.id === r.hotel), o = (r.occupants || []).filter(P);
      if (h && o.length) add(o, 'h', num(r.price) * H.stayNights(h) / o.length);
    });
    s.food.forEach(m => add(m.guests, 'f', num(m.cost)));
    const k = K.perPersonTotal(s);
    for (const id in c) c[id].k = k;
    for (const id in c) c[id].sum = c[id].t + c[id].c + c[id].h + c[id].f + c[id].k;
    return c;
  }
  return { P, pname, occ, has, chips, costs, stays, roomOf };
}
