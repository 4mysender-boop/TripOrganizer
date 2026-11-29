import { esc, num, money, badge, ui } from '../util.js';

export default {
  id: 'food', title: 'Харчування', coll: 'food', item: 'прийом їжі',
  fields: [
    { k: 'meal', l: 'Що', t: 'select', o: ['Сніданок', 'Обід', 'Вечеря', 'Перекус'] },
    { k: 'place', l: 'Де', req: 1 },
    { k: 'date', l: 'Дата', t: 'date' }, { k: 'time', l: 'Час', t: 'time' },
    { k: 'cost', l: 'Орієнтовно на особу, ₴', t: 'number' },
    { k: 'status', l: 'Статус', t: 'select', o: ['Заплановано', 'Забронювали столик', 'Самі готуємо', 'Входить у проживання'] },
    { k: 'guests', l: 'Хто', t: 'people' }, { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  render(s) {
    const diets = s.people.filter(p => p.diet);
    return ui.head('Харчування', 'Сніданки, обіди й вечері: де, о котрій і для кого.', 'food') +
      (diets.length ? `<div class="alert"><b>Врахуйте:</b>${diets.map(p => `<span class="chip">${esc(p.name)} — ${esc(p.diet)}</span>`).join('')}</div>` : '') +
      (s.food.length ? ui.days(s.food, l => `<div class="tl">${l.map(m => `<div class="t">${esc(m.time || '—')}</div><article class="card"><header><h3>${esc(m.meal)} · ${esc(m.place)}</h3>${badge(m.status)}</header><p class="muted" style="margin:0">${(m.guests || []).length} осіб · ${num(m.cost) ? money(num(m.cost)) + ' з особи' : 'без окремих витрат'}${m.note ? ' · ' + esc(m.note) : ''}</p><div class="actions"><span class="sp"></span>${ui.editBtn('food', m.id)}</div></article>`).join('')}</div>`)
        : ui.empty('Додайте перший прийом їжі.'));
  }
};
