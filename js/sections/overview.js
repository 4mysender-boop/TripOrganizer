// «Огляд»: головний екран поїздки — ключові цифри, що ще не зроблено, бюджет і маршрут по днях,
// у якому зведено всі розділи (квитки, заселення, харчування, програма).
import { esc, money, fdate, short, num, ui } from '../util.js';
import * as H from '../hotels/logic.js';
import * as K from '../culture/logic.js';
import { hard } from './food.js';

/** Усі події поїздки з датою — використовується і тут, і в «Скопіювати план». */
export function timeline(s, d) {
  const ev = [];
  for (const t of s.tickets) ev.push({ date: t.date, time: t.time, kind: 'Квиток', title: `${t.from} → ${t.to}`, sub: [t.kind, t.number, t.status].filter(Boolean).join(' · '), go: 'tickets' });
  for (const h of d.stays) {
    if (h.checkin) ev.push({ date: h.checkin, time: '14:00', kind: 'Заселення', title: h.name, sub: [h.city, h.status].filter(Boolean).join(' · '), go: 'hotels' });
    if (h.checkout) ev.push({ date: h.checkout, time: '12:00', kind: 'Виїзд', title: h.name, sub: h.city || '', go: 'hotels' });
  }
  for (const m of s.food) ev.push({ date: m.date, time: m.time, kind: m.meal || 'Їжа', title: m.place, sub: m.status || '', go: 'food' });
  for (const a of K.timed(s)) ev.push({ date: a.date, time: a.time, kind: K.CATS[a.cat] || 'Програма', title: a.name, sub: `${String(a.dur).replace('.', ',')} год`, go: 'program' });
  return ev.sort((a, b) => ((a.date || '9') + (a.time || '')).localeCompare((b.date || '9') + (b.time || '')));
}

export default {
  id: 'overview', title: 'Огляд', coll: null,
  icon: 'M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5',
  count: () => '',
  render(s, d) {
    const n = s.people.length, c = d.costs(), tot = Object.values(c).reduce((a, x) => a + x.sum, 0);
    const t = s.trip, days = Math.max(0, ...[t.start && t.end ? Math.round((new Date(t.end) - new Date(t.start)) / 864e5) + 1 : 0]);
    const kpi = (l, v, sub = '') => `<div class="kpi card"><span class="muted">${l}</span><b>${v}</b>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
    const meter = (l, k, go) => { const v = s.people.filter(p => d.has[k](p.id)).length, pc = n ? Math.round(v / n * 100) : 0; return `<a class="meter" href="#${go}"><span>${l}</span><span class="bar"><i class="${pc < 100 ? 'low' : ''}" style="width:${pc}%"></i></span><b>${v} з ${n}</b></a>`; };
    const sum = k => Object.values(c).reduce((a, x) => a + x[k], 0);
    const cats = [['Квитки', 't'], ['Авто', 'c'], ['Житло', 'h'], ['Харчування', 'f'], ['Програма', 'k']].map(([l, k]) => [l, n ? sum(k) / n : 0]);
    const max = Math.max(1, ...cats.map(x => x[1]));
    // що ще зробити
    const todo = [];
    const no = k => s.people.filter(p => !d.has[k](p.id));
    if (no('t').length) todo.push(['tickets', `Без квитка: ${no('t').map(p => p.name).join(', ')}`]);
    if (s.cars.length && no('c').length) todo.push(['cars', `Без місця в авто: ${no('c').map(p => p.name).join(', ')}`]);
    if (!d.stays.length) todo.push(['hotels', 'Не обрано жодного готелю']);
    else if (no('h').length) todo.push(['hotels', `Не поселені: ${no('h').map(p => p.name).join(', ')}`]);
    for (const h of d.stays) for (const e of H.validate(s, h, num(s.hsearch?.perRoom) || 2).errors) todo.push(['hotels', `${h.name}: ${e}`]);
    const unpaid = s.tickets.filter(x => x.status !== 'Оплачено').length + d.stays.filter(h => h.status === 'Обрано').length;
    if (unpaid) todo.push(['tickets', `Ще не оплачено або не заброньовано: ${unpaid}`]);
    if (!K.brief(s).sel.length) todo.push(['program', 'Культурну програму ще не зібрано']);
    const diets = s.people.filter(p => hard(p).length);
    if (diets.length) todo.push(['food', `Врахувати в харчуванні: ${diets.map(p => `${p.name} — ${hard(p).join(', ')}`).join('; ')}`]);
    const noForm = s.people.filter(p => !p.dietType && !(p.allergies || []).length).length;
    if (noForm) todo.push(['food', `Анкети харчових вподобань не заповнили: ${noForm}`]);
    // маршрут
    const ev = timeline(s, d), byDay = {};
    ev.forEach(e => (byDay[e.date || ''] ??= []).push(e));
    const it = Object.keys(byDay).map((date, i) => `<section class="iday"><header><span class="dnum">${date ? 'День ' + (i + 1) : '—'}</span><h3>${esc(date ? fdate(date) : 'Без дати')}</h3></header>
      ${byDay[date].map(e => `<a class="ievent" href="#${e.go}"><time>${esc(e.time || '')}</time><span class="kind k-${e.go}">${esc(e.kind)}</span><span><b>${esc(e.title)}</b>${e.sub ? `<small class="muted">${esc(e.sub)}</small>` : ''}</span></a>`).join('')}</section>`).join('');
    return `<div class="kpis">${kpi('Учасників', n)}${kpi('Днів', days || '—', t.start ? `${esc(short(t.start))} – ${esc(short(t.end))}` : '')}${kpi('Бюджет на особу', money(n ? tot / n : 0), 'у середньому')}${kpi('Разом на групу', money(tot))}</div>
      <div class="ogrid"><div class="ocol">
        <section class="card"><h3>Готовність</h3>${meter('Квитки', 't', 'tickets')}${meter('Місце в авто', 'c', 'cars')}${meter('Поселення', 'h', 'hotels')}</section>
        <section class="card"><h3>Що ще зробити</h3>${todo.length ? `<ul class="todo">${todo.map(([go, txt]) => `<li><a href="#${go}">${esc(txt)}</a></li>`).join('')}</ul>` : '<p class="muted">Усе готово — гарної поїздки!</p>'}</section>
        <section class="card"><h3>Бюджет на особу</h3>${cats.map(([l, v]) => `<div class="brow"><span>${l}</span><span class="bar"><i style="width:${Math.round(v / max * 100)}%"></i></span><b>${money(v)}</b></div>`).join('')}</section>
        ${t.note ? `<section class="card"><h3>Нотатка</h3><p style="margin:0">${esc(t.note)}</p></section>` : ''}
      </div><section class="card itin"><h3>Маршрут по днях</h3>${ev.length ? it : '<p class="muted">Тут з\'явиться маршрут, щойно ви додасте квитки, готелі, харчування або програму.</p>'}</section></div>`;
  }
};
