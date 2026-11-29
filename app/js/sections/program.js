import { esc, num, money, safeLink, ui } from '../util.js';

export default {
  id: 'program', title: 'Програма', coll: 'program', item: 'подія',
  fields: [
    { k: 'title', l: 'Що', req: 1 }, { k: 'place', l: 'Де' },
    { k: 'date', l: 'Дата', t: 'date' }, { k: 'time', l: 'Час', t: 'time' },
    { k: 'price', l: 'Ціна за особу, ₴', t: 'number' }, { k: 'link', l: 'Посилання' },
    { k: 'guests', l: 'Хто йде', t: 'people' }, { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  render(s, d) {
    return ui.head('Культурна програма', 'Екскурсії, походи й розваги за днями.', 'program') +
      (s.program.length ? ui.days(s.program, l => `<div class="tl">${l.map(e => `<div class="t">${esc(e.time || '—')}</div><article class="card"><header><div><h3>${esc(e.title)}</h3><p class="muted" style="margin:4px 0 0">${esc(e.place)}</p></div>${num(e.price) ? `<span class="price">${money(num(e.price))}</span>` : '<span class="badge ok">Безкоштовно</span>'}</header>${e.note ? `<p style="margin:0">${esc(e.note)}</p>` : ''}<div>${d.chips(e.guests)}</div><div class="actions">${safeLink(e.link)}<span class="sp"></span>${ui.editBtn('program', e.id)}</div></article>`).join('')}</div>`)
        : ui.empty('Додайте першу подію програми.'));
  }
};
