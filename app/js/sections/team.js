import { esc, money, ui } from '../util.js';

export default {
  id: 'team', title: 'Команда', coll: 'people', item: 'учасник',
  fields: [
    { k: 'name', l: "Ім'я", req: 1 },
    { k: 'role', l: 'Роль' },
    { k: 'phone', l: 'Телефон', t: 'tel' },
    { k: 'diet', l: 'Харчові обмеження' },
    { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  render(s, d) {
    const c = d.costs(), yes = b => `<span class="dot${b ? '' : ' no'}"></span>${b ? 'є' : 'немає'}`;
    const total = Object.values(c).reduce((a, x) => a + x.sum, 0);
    return ui.head('Команда', 'Хто їде, контакти й особисті витрати кожного.', 'people') + (s.people.length
      ? `<div class="scroll"><table class="stack"><thead><tr><th>Ім'я</th><th>Роль</th><th>Телефон</th><th>Харчування</th><th>Квиток</th><th>Авто</th><th>Житло</th><th class="n">Витрати</th><th></th></tr></thead><tbody>${s.people.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.role)}</td><td>${esc(p.phone)}</td><td>${esc(p.diet)}</td><td>${yes(d.has.t(p.id))}</td><td>${yes(d.has.c(p.id))}</td><td>${yes(d.has.h(p.id))}</td><td class="n">${money(c[p.id].sum)}</td><td>${ui.editBtn('people', p.id)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Разом</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="n">${money(total)}</td><td></td></tr></tfoot></table></div>`
      : ui.empty('Додайте учасників поїздки — далі їх можна буде садити в авто, поселяти й вписувати в квитки.'));
  },
  // Видаляючи людину, прибираємо її з усіх записів.
  async onDelete(id, api) {
    for (const coll of ['tickets', 'hotels', 'food', 'program'])
      for (const x of api.state[coll]) for (const f of ['pax', 'guests'])
        if ((x[f] || []).includes(id)) await api.save(coll, { ...x, [f]: x[f].filter(i => i !== id) });
    for (const car of api.state.cars) if (car.driver === id) await api.save('cars', { ...car, driver: '' });
  }
};
