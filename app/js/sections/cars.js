import { esc, num, money, ui } from '../util.js';

export default {
  id: 'cars', icon: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', title: 'Авто', coll: 'cars', item: 'авто',
  fields: [
    { k: 'name', l: 'Авто', req: 1 }, { k: 'plate', l: 'Номер' },
    { k: 'driver', l: 'Водій', t: 'person' },
    { k: 'seats', l: 'Місць разом з водієм', t: 'number' },
    { k: 'fuel', l: 'Пальне й оренда, ₴', t: 'number' },
    { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  render(s, d) {
    const un = s.people.filter(p => !d.has.c(p.id));
    const seat = (id, car) => `<div class="seat" draggable="true" data-pid="${esc(id)}"><span>${esc(d.pname(id))}${car && car.driver === id ? ' <small>водій</small>' : ''}</span><select data-move="${esc(id)}" aria-label="Авто для ${esc(d.pname(id))}"><option value="">Без авто</option>${s.cars.map(c => `<option value="${esc(c.id)}"${d.P(id)?.car === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`;
    const card = car => {
      const o = d.occ(car.id), n = num(car.seats), free = n - o.length;
      return `<article class="card car" data-drop="${esc(car.id)}"><header><div><h3>${esc(car.name)}</h3><p class="muted" style="margin:4px 0 0">${esc(car.plate)}${car.plate ? ' · ' : ''}водій: ${esc(d.pname(car.driver))}</p></div>${ui.editBtn('cars', car.id)}</header><div class="seats">${o.map(id => seat(id, car)).join('')}${'<span class="seat empty">вільне місце</span>'.repeat(Math.max(0, free))}</div><p class="muted" style="margin:0">${o.length} з ${n} місць${free < 0 ? ` · <b class="warn">перевантажено на ${-free}</b>` : ''} · ${money(num(car.fuel))}, з особи ${o.length ? money(num(car.fuel) / o.length) : '—'}</p>${car.note ? `<p style="margin:0">${esc(car.note)}</p>` : ''}</article>`;
    };
    return ui.head('Авто', 'Перетягніть людину в авто або виберіть його у списку під іменем.', 'cars', s.cars.length ? '<button data-auto>Розсадити решту автоматично</button>' : '') +
      (s.cars.length ? `<div class="grid2">${s.cars.map(card).join('')}<article class="card car pool" data-drop=""><h3>Без авто · ${un.length}</h3><div class="seats">${un.map(p => seat(p.id, null)).join('') || '<p class="muted">Усі розсаджені</p>'}</div></article></div>`
        : ui.empty('Додайте авто — вкажіть водія та кількість місць.'));
  },
  // Водій автоматично сідає у своє авто.
  async onSaved(car, api) {
    const p = api.d().P(car.driver);
    if (p && p.car !== car.id) await api.save('people', { ...p, car: car.id });
  },
  async onDelete(id, api) {
    for (const p of api.state.people) if (p.car === id) await api.save('people', { ...p, car: '' });
  },
  bind(main, api) {
    const move = async (pid, cid) => {
      const d = api.d(), p = d.P(pid); if (!p) return;
      await api.save('people', { ...p, car: cid || '' });
      for (const c of api.state.cars) if (c.driver === pid && c.id !== cid) await api.save('cars', { ...c, driver: '' });
    };
    main.addEventListener('change', e => { if (e.target.matches('[data-move]')) move(e.target.dataset.move, e.target.value); });
    main.addEventListener('click', async e => {
      if (!e.target.closest('[data-auto]')) return;
      const d = api.d(), load = Object.fromEntries(api.state.cars.map(c => [c.id, d.occ(c.id).length]));
      for (const p of api.state.people.filter(p => !d.has.c(p.id))) {
        const c = api.state.cars.find(c => load[c.id] < num(c.seats));
        if (c) { load[c.id]++; await api.save('people', { ...p, car: c.id }); }
      }
    });
    main.addEventListener('dragstart', e => { const el = e.target.closest?.('[data-pid]'); if (el) { e.dataTransfer.setData('text/plain', el.dataset.pid); e.dataTransfer.effectAllowed = 'move'; } });
    main.addEventListener('dragover', e => { const el = e.target.closest('[data-drop]'); if (el) { e.preventDefault(); el.classList.add('over'); } });
    main.addEventListener('dragleave', e => { const el = e.target.closest('[data-drop]'); if (el && !el.contains(e.relatedTarget)) el.classList.remove('over'); });
    main.addEventListener('drop', e => { const el = e.target.closest('[data-drop]'); if (!el) return; e.preventDefault(); move(e.dataTransfer.getData('text/plain'), el.dataset.drop); });
  }
};
