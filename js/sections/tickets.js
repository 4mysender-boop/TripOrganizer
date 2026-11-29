import { esc, num, money, badge, ui, STATUS } from '../util.js';
import { missing } from './shared.js';
import { tripInfo } from '../trip.js';

export default {
  id: 'tickets', icon: 'M4 6h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 6v10', title: 'Квитки', coll: 'tickets', item: 'квиток',
  fields: [
    { k: 'kind', l: 'Транспорт', t: 'select', o: ['Потяг', 'Літак', 'Автобус', 'Пором'] },
    { k: 'number', l: 'Рейс / номер' },
    { k: 'from', l: 'Звідки', req: 1 }, { k: 'to', l: 'Куди', req: 1 },
    { k: 'date', l: 'Дата', t: 'date' }, { k: 'time', l: 'Час', t: 'time' },
    { k: 'price', l: 'Ціна за особу, ₴', t: 'number' },
    { k: 'status', l: 'Статус', t: 'select', o: STATUS },
    { k: 'pax', l: 'Пасажири', t: 'people' },
    { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  defaults: s => { const t = tripInfo(s); return { to: t.city, date: t.start }; },
  render(s, d) {
    return ui.head('Квитки', 'Потяги, літаки й автобуси: хто їде, коли й чи вже оплачено.', 'tickets') +
      missing(s, d, 't', 'Ще без жодного квитка', 'Квитки є в усіх') +
      (s.tickets.length ? ui.days(s.tickets, l => l.map(t => `<article class="stub"><div class="main"><div class="route"><b>${esc(t.from)}</b><i></i><b>${esc(t.to)}</b></div><p class="muted" style="margin:6px 0">${esc(t.time)} · ${esc(t.kind)} ${esc(t.number)}${t.note ? ' · ' + esc(t.note) : ''}</p><div>${d.chips(t.pax)}</div></div><div class="side">${badge(t.status)}<span class="price">${money(num(t.price))}</span><small class="muted">за особу · ${(t.pax || []).length} пас.</small>${ui.editBtn('tickets', t.id)}</div></article>`).join(''))
        : ui.empty('Квитків поки немає.'));
  }
};
