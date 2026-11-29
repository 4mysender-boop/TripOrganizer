import { esc, num, money, badge, short, nights, safeLink, ui, STATUS } from '../util.js';
import { missing } from './shared.js';

export default {
  id: 'hotels', title: 'Готелі', coll: 'hotels', item: 'житло',
  fields: [
    { k: 'name', l: 'Назва', req: 1 }, { k: 'city', l: 'Місто' },
    { k: 'checkin', l: 'Заїзд', t: 'date' }, { k: 'checkout', l: 'Виїзд', t: 'date' },
    { k: 'rooms', l: 'Номери' }, { k: 'price', l: 'Вартість усього, ₴', t: 'number' },
    { k: 'status', l: 'Статус', t: 'select', o: STATUS }, { k: 'link', l: 'Посилання на бронь' },
    { k: 'guests', l: 'Хто живе', t: 'people' }, { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  render(s, d) {
    const card = h => {
      const n = nights(h.checkin, h.checkout), g = (h.guests || []).filter(d.P).length;
      return `<article class="card"><header><div><h3>${esc(h.name)}</h3><p class="muted" style="margin:4px 0 0">${esc(h.city)}</p></div>${badge(h.status)}</header><p style="margin:0"><b>${esc(short(h.checkin))} – ${esc(short(h.checkout))}</b> · ${n} ноч.${h.rooms ? ' · ' + esc(h.rooms) : ''}</p><div>${d.chips(h.guests)}</div><p style="margin:0"><span class="price">${money(num(h.price))}</span> <span class="muted">${g && n ? '· ' + money(num(h.price) / g / n) + ' з особи за ніч' : ''}</span></p>${h.note ? `<p class="muted" style="margin:0">${esc(h.note)}</p>` : ''}<div class="actions">${safeLink(h.link)}<span class="sp"></span>${ui.editBtn('hotels', h.id)}</div></article>`;
    };
    return ui.head('Готелі', 'Де ночуємо, хто з ким і скільки це коштує.', 'hotels') +
      missing(s, d, 'h', 'Ще не поселені', 'Поселені всі') +
      (s.hotels.length ? `<div class="grid2">${[...s.hotels].sort((a, b) => (a.checkin || '9').localeCompare(b.checkin || '9')).map(card).join('')}</div>` : ui.empty('Житла поки немає.'));
  }
};
