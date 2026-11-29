// Розділ «Готелі». Об'єднує два блоки команди:
//  • підбір і порівняння готелів (скіл .claude/skills/hotel-picker);
//  • розселення по номерах (скіл .claude/skills/hotel-rooming).
// Логіка — у js/hotels/logic.js.
import { esc, num, money, short, uid, safeLink, badge, ui } from '../util.js';
import { openForm } from '../form.js';
import * as H from '../hotels/logic.js';
import { tripInfo, linked, markOwn, linkNote } from '../trip.js';

const LINKS = { place: ['city'], group: ['group'] };

let view = 'search', stay = '', draft = {}, note = '', pendingMixed = null;

const FIELDS = [
  { k: 'name', l: 'Назва', req: 1 }, { k: 'city', l: 'Місто', req: 1 },
  { k: 'address', l: 'Адреса' }, { k: 'stars', l: 'Зірок', t: 'select', o: ['', '1', '2', '3', '4', '5'] },
  { k: 'distance_km', l: 'Відстань до місця подій, км', t: 'number' }, { k: 'parking', l: 'Паркінг', t: 'select', o: ['Невідомо', 'Так', 'Ні'] },
  { k: 'rating', l: 'Рейтинг (з 10)', t: 'number' }, { k: 'reviews', l: 'Кількість відгуків', t: 'number' },
  ...H.KEYS.map(([k, l]) => ({ k, l: `Оцінка «${l}» (0–10)`, t: 'number' })),
  { k: 'complaints', l: 'Свіжі скарги (за останні 3 міс.)' },
  { k: 'checkin', l: 'Заїзд', t: 'date' }, { k: 'checkout', l: 'Виїзд', t: 'date' },
  { k: 'status', l: 'Статус', t: 'select', o: H.HSTATUS }, { k: 'link', l: 'Посилання (https://…)' },
  { k: 'rooms', l: 'Номери', t: 'rooms' }, { k: 'note', l: 'Нотатка', t: 'area' }
];

function crit(s) {
  const t = tripInfo(s), { values, own } = linked(s.hsearch, LINKS, { city: t.city, group: t.people || 1 });
  const c = { perRoom: 2, minRating: 7.5, maxPrice: '', maxDist: '', parking: 'Ні', mode: 'balance', sort: 'score', ...s.hsearch, ...values, ...draft, own };
  return { ...c, perRoom: Math.min(6, Math.max(1, Math.round(num(c.perRoom)) || 1)), group: Math.max(1, Math.round(num(c.group)) || 1), minRating: num(c.minRating), maxPrice: num(c.maxPrice), maxDist: num(c.maxDist) };
}
const hue = id => { let h = 0; for (const ch of String(id)) h += ch.charCodeAt(0); return Math.round((h * 137.5 + 200) % 360); }; // «золотий кут» — сусідні готелі різних кольорів
const stars = n => n ? `<span class="stars" aria-label="${n} зірки">${'★'.repeat(Math.min(5, num(n)))}</span>` : '';
const rbox = (r, n) => `<div class="rbox"><div><b>${esc(H.ratingWord(num(r)))}</b><small>${n ? esc(n) + ' відгуків' : 'немає відгуків'}</small></div><span class="rscore">${num(r) ? num(r).toFixed(1) : '—'}</span></div>`;
const cover = h => `<div class="cover" style="--h:${hue(h.id)}"><span>${esc((h.name || '?').replace(/[«»"]/g, '').trim().slice(0, 1))}</span></div>`;

function filters(s, c) {
  const cities = [...new Set(s.hotels.map(h => (h.city || '').trim()).filter(Boolean))];
  const inp = (k, l, v, extra = '') => `<label>${l}<input data-hs="${k}" id="hs-${k}" type="number" value="${esc(v || '')}" ${extra}></label>`;
  return `<aside class="filters card"><h3>Фільтри</h3>
    <label>Місце (місто, район, країна)<input data-hs="city" id="hs-city" list="hs-cities" value="${esc(c.city)}" placeholder="Усі"><datalist id="hs-cities">${cities.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    ${inp('group', 'Людей у групі', c.group, 'min="1"')}${inp('perRoom', 'Людей в одному номері', c.perRoom, 'min="1" max="6"')}
    ${inp('minRating', 'Мінімальний рейтинг', c.minRating, 'min="0" max="10" step="0.1"')}${inp('maxPrice', 'Ціна за номер за ніч до, ₴', c.maxPrice, 'min="0" step="100"')}
    ${inp('maxDist', 'Відстань до, км', c.maxDist, 'min="0" step="0.1"')}
    <label class="ck"><input type="checkbox" data-hs="parking" id="hs-parking"${H.yes(c.parking) ? ' checked' : ''}> Потрібен паркінг</label>
    <p class="muted" style="margin:4px 0 0;font-size:13px">Потрібно номерів: <b>${H.roomsNeeded(c.group, c.perRoom)}</b></p>
    ${linkNote(c.own, [['place', 'місце', c.city || 'усі'], ['group', 'людей у групі', c.group]], 'data-hreset')}
  </aside>`;
}

function results(s, c) {
  const list = H.search(s.hotels, c), ok = list.filter(x => !x.why.length);
  const card = (x, i) => {
    const h = x.hotel, n = H.stayNights(h), total = x.room ? x.room.price * x.room.count : 0;
    return `<article class="hcard${x.why.length ? ' off' : ''}">${cover(h)}
      <div class="hbody"><header><div><h3>${esc(h.name)} ${stars(h.stars)}</h3><p class="muted">${esc(h.city)}${h.address ? ' · ' + esc(h.address) : ''}${h.distance_km !== '' && h.distance_km != null ? ` · ${esc(h.distance_km)} км` : ''} · паркінг: ${esc(h.parking || 'невідомо').toLowerCase()}</p></div>${rbox(h.rating, h.reviews)}</header>
      ${x.room ? `<p class="room"><b>${x.room.count} × ${esc(x.room.type)}</b> · до ${x.room.capacity} ос. у номері · вільних ${x.room.available}</p>` : ''}
      <div class="tags">${x.why.length ? `<span class="tag bad">Не підходить: ${esc(x.why.join(', '))}</span>` : H.explain(x, c.perRoom).map(([t, k]) => `<span class="tag ${k}">${esc(t)}</span>`).join('')}</div></div>
      <div class="hside">${x.why.length ? '' : `<span class="score" title="Бал з урахуванням рейтингу, відгуків і ціни">${i === 0 && c.sort === 'score' ? 'Найкращий вибір · ' : ''}бал ${Math.round(x.score)}</span>`}
        ${x.room ? `<span class="muted">${n} ноч., ${x.room.count} ном.</span><span class="price">${money(total * n)}</span><span class="muted">${money(x.room.price)} за номер за ніч</span>` : ''}
        ${H.isStay(h) ? badge(h.status) : (x.why.length ? '' : `<button class="primary" data-hpick="${esc(h.id)}" data-write>Обрати</button>`)}
        <button class="ghost sm" data-edit="hotels:${esc(h.id)}">Змінити</button></div></article>`;
  };
  return `<div class="rhead"><p><b>${ok.length}</b> ${ok.length === 1 ? 'готель підходить' : 'готелів підходять'} із ${list.length}</p>
    <div class="modes" role="group" aria-label="Що важливіше">${Object.entries(H.MODES).map(([k, m]) => `<button class="kchip" data-hmode="${k}" aria-pressed="${c.mode === k}" title="${esc(m.hint)}">${m.label}</button>`).join('')}</div>
    <label class="inline">Сортувати<select data-hs="sort" id="hs-sort">${Object.entries(H.SORTS).map(([k, l]) => `<option value="${k}"${c.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${list.length ? list.map(card).join('') : ui.empty('Готелів поки немає. Додайте варіанти вручну або імпортуйте JSON, який підготує Claude зі скілами hotel-picker / hotel-rooming.')}`;
}

function mine(s, d) {
  const stays = [...d.stays].sort((a, b) => (a.checkin || '9').localeCompare(b.checkin || '9'));
  if (!stays.length) return ui.empty('Ви ще не обрали жодного готелю. Перейдіть у «Пошук і порівняння» й натисніть «Обрати».');
  return `<div class="grid2">${stays.map(h => {
    const rooms = s.rooms.filter(r => r.hotel === h.id), n = H.stayNights(h);
    const housed = new Set(rooms.flatMap(r => r.occupants || [])).size, cost = rooms.reduce((a, r) => a + num(r.price), 0) * n;
    return `<article class="card"><header><div><h3>${esc(h.name)} ${stars(h.stars)}</h3><p class="muted" style="margin:4px 0 0">${esc(h.city)}${h.address ? ' · ' + esc(h.address) : ''}</p></div>${badge(h.status)}</header>
      <p style="margin:0"><b>${esc(short(h.checkin))} – ${esc(short(h.checkout))}</b> · ${n} ноч. · ${rooms.length} ном. · поселено ${housed} з ${s.people.length}</p>
      <p style="margin:0"><span class="price">${money(cost)}</span> <span class="muted">${housed ? '· ' + money(cost / housed) + ' з особи' : ''}</span></p>
      ${h.note ? `<p class="muted" style="margin:0">${esc(h.note)}</p>` : ''}
      <div class="actions">${safeLink(h.link)}<span class="sp"></span><button class="ghost sm" data-hstay="${esc(h.id)}">Розселення</button>${ui.editBtn('hotels', h.id)}</div></article>`;
  }).join('')}</div>`;
}

function rooming(s, d, c) {
  const stays = d.stays;
  if (!stays.length) return ui.empty('Спершу оберіть готель — тоді тут можна буде розселити команду по номерах.');
  if (!stays.some(h => h.id === stay)) stay = stays[0].id;
  const h = stays.find(x => x.id === stay), rooms = s.rooms.filter(r => r.hotel === h.id);
  const v = H.validate(s, h, c.perRoom), placed = new Set(rooms.flatMap(r => r.occupants || []));
  const pool = s.people.filter(p => !placed.has(p.id));
  const opts = pid => `<option value="">Без місця</option>${rooms.map((r, i) => `<option value="${esc(r.id)}"${(r.occupants || []).includes(pid) ? ' selected' : ''}>Номер ${i + 1}</option>`).join('')}`;
  const g = p => H.gk(p) === 'ч' ? 'ч' : H.gk(p) === 'ж' ? 'ж' : '?';
  const seat = id => { const p = d.P(id); return `<div class="seat" draggable="true" data-hpid="${esc(id)}"><span>${esc(p?.name || '—')} <small class="g${g(p)}">${g(p)}</small>${H.yes(p?.single) ? ' <small>окремо</small>' : ''}</span><select data-hmove="${esc(id)}" aria-label="Номер для ${esc(p?.name || '')}" data-write>${opts(id)}</select></div>`; };
  const types = H.roomTypes(h);
  return `<div class="stays" role="group" aria-label="Готель">${stays.map(x => `<button class="kchip" data-hstay="${esc(x.id)}" aria-pressed="${x.id === h.id}">${esc(x.name)} · ${esc(short(x.checkin))}</button>`).join('')}</div>
    <div class="shead" style="margin-top:14px"><p class="muted" style="margin:0">До ${c.perRoom} ос. в номері (змінюється у фільтрах пошуку). Чоловіки й жінки окремо, бажані сусіди — разом.</p>
      <div class="btns"><button data-hauto data-write>Розселити автоматично</button>${types.length ? `<select id="hnewtype" aria-label="Тип нового номера" data-write>${types.map((t, i) => `<option value="${i}">${esc(t.type)} (${t.capacity} міс.)</option>`).join('')}</select><button data-hadd data-write>+ Номер</button>` : ''}<button class="ghost" data-hclear data-write>Очистити</button></div></div>
    ${pendingMixed ? `<div class="alert"><b>Змішане заселення:</b> ${esc(d.pname(pendingMixed.pid))} у номер із людьми іншої статі. Робіть так лише за погодженням (наприклад, подружжя). <button class="danger sm" data-hforce>Підтвердити</button> <button class="ghost sm" data-hcancel>Скасувати</button></div>` : ''}
    ${v.errors.length ? `<div class="alert"><b>Помилки:</b> ${esc(v.errors.join('; '))}</div>` : ''}
    ${v.warnings.length ? `<div class="alert soft"><b>Увага:</b> ${esc(v.warnings.join('; '))}</div>` : (rooms.length ? '<div class="alert okay"><b>Розселення без зауважень</b></div>' : '')}
    <div class="grid2">${rooms.map((r, i) => {
      const occ = (r.occupants || []).filter(d.P), free = num(r.capacity) - occ.length;
      return `<article class="card car" data-hdrop="${esc(r.id)}"><header><div><h3>Номер ${i + 1}</h3><p class="muted" style="margin:4px 0 0">${esc(r.type)} · ${num(r.capacity)} міс. · ${money(num(r.price))}/ніч</p></div>${occ.length ? '' : `<button class="ghost sm" data-hdelroom="${esc(r.id)}" data-write>Прибрати</button>`}</header>
        <div class="seats">${occ.map(seat).join('')}${'<span class="seat empty">вільне місце</span>'.repeat(Math.max(0, free))}</div></article>`;
    }).join('')}<article class="card car pool" data-hdrop=""><h3>Без місця · ${pool.length}</h3><div class="seats">${pool.map(p => seat(p.id)).join('') || '<p class="muted">Усі розселені</p>'}</div></article></div>`;
}

export default {
  id: 'hotels', title: 'Готелі', coll: 'hotels', item: 'готель', fields: FIELDS,
  icon: 'M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3M7 11.5a1.5 1.5 0 1 0 0-.01',
  defaults: s => { const t = tripInfo(s); return { city: t.city, checkin: t.start, checkout: t.end, status: 'Варіант', parking: 'Невідомо' }; },
  render(s, d) {
    const c = crit(s);
    const tabs = [['search', 'Пошук і порівняння'], ['mine', `Мої готелі · ${d.stays.length}`], ['rooming', 'Розселення']];
    const missing = s.people.filter(p => !d.has.h(p.id));
    return ui.head('Готелі', 'Порівняйте варіанти, оберіть готель і розселіть команду по номерах.', 'hotels', '<button data-hexport>Запит для скіла</button><button data-himport data-write>Імпорт JSON</button>') +
      `<div class="subtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${view === k}" data-hview="${k}">${l}</button>`).join('')}</div>` +
      (note ? `<div class="alert soft">${esc(note)}</div>` : '') +
      (view !== 'search' && s.people.length ? (missing.length ? `<div class="alert"><b>Ще не поселені в усіх обраних готелях:</b>${d.chips(missing.map(p => p.id))}</div>` : '<div class="alert okay"><b>Поселені всі</b></div>') : '') +
      (view === 'search' ? `<div class="hgrid">${filters(s, c)}<div>${results(s, c)}</div></div>` : view === 'mine' ? mine(s, d) : rooming(s, d, c));
  },
  async onDelete(id, api) { for (const r of api.state.rooms) if (r.hotel === id) await api.remove('rooms', r.id); },
  bind(main, api) {
    const s = api.state, redraw = () => api.refresh();
    const saveCrit = () => { const v = markOwn(s.hsearch, draft, LINKS, crit(s)); draft = {}; return api.saveMeta('hsearch', v); };
    main.addEventListener('input', e => { const k = e.target.dataset?.hs; if (!k) return; draft[k] = e.target.type === 'checkbox' ? (e.target.checked ? 'Так' : 'Ні') : e.target.value; if (e.target.type === 'checkbox') saveCrit(); else redraw(); });
    main.addEventListener('change', e => {
      if (e.target.dataset?.hs) saveCrit();
      if (e.target.dataset?.hmove != null && e.target.matches('[data-hmove]')) move(e.target.dataset.hmove, e.target.value);
    });
    const hotel = () => s.hotels.find(h => h.id === stay);
    async function move(pid, rid, force = false) {
      note = ''; const h = hotel(); if (!h) return;
      const rooms = s.rooms.filter(r => r.hotel === h.id), target = rooms.find(r => r.id === rid);
      if (target && !(target.occupants || []).includes(pid)) {
        const occ = (target.occupants || []).filter(i => s.people.some(p => p.id === i));
        if (occ.length >= num(target.capacity)) { note = `Номер повний: ${occ.length} з ${num(target.capacity)} місць. Спершу звільніть місце або додайте номер.`; return redraw(); }
        const P = id => s.people.find(p => p.id === id), gs = new Set(occ.concat(pid).map(id => H.gk(P(id))));
        if (!force && gs.size > 1 && !gs.has('?')) { pendingMixed = { pid, rid }; return redraw(); }
      }
      pendingMixed = null;
      for (const r of rooms) if (r.id !== rid && (r.occupants || []).includes(pid)) await api.save('rooms', { ...r, occupants: r.occupants.filter(i => i !== pid) });
      if (target && !(target.occupants || []).includes(pid)) await api.save('rooms', { ...target, occupants: [...(target.occupants || []), pid] });
      redraw();
    }
    main.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      const ds = t.dataset;
      if (ds.hview) { view = ds.hview; note = ''; pendingMixed = null; return redraw(); }
      if (ds.hstay) { stay = ds.hstay; view = 'rooming'; note = ''; pendingMixed = null; return redraw(); }
      if (ds.hreset) { const own = { ...(s.hsearch.own || {}) }; delete own[ds.hreset]; draft = {}; return api.saveMeta('hsearch', { ...s.hsearch, own }); }
      if (ds.hmode) { draft.mode = ds.hmode; return saveCrit(); }
      if (ds.hpick != null) {
        const h = s.hotels.find(x => x.id === ds.hpick); if (!h) return;
        const t0 = s.trip || {};
        await api.save('hotels', { ...h, status: 'Обрано', checkin: h.checkin || t0.start || '', checkout: h.checkout || t0.end || '' });
        stay = h.id; view = 'rooming'; note = 'Готель обрано. Натисніть «Розселити автоматично» або розставте людей вручну.'; return redraw();
      }
      if ('hforce' in ds && pendingMixed) return move(pendingMixed.pid, pendingMixed.rid, true);
      if ('hcancel' in ds) { pendingMixed = null; return redraw(); }
      const h = hotel();
      if ('hauto' in ds && h) {
        const c = crit(s), used = s.rooms.filter(r => r.hotel === h.id), placed = new Set(used.flatMap(r => r.occupants || []));
        const { rooms, left } = H.allocate(s.people.filter(p => !placed.has(p.id)), h, c.perRoom, used);
        for (const r of rooms) await api.save('rooms', { id: uid(), hotel: h.id, ...r });
        const unconf = H.roomTypes(h).filter(t => t.available == null).length;
        note = left.length ? `Не вистачило місць для: ${left.map(p => p.name).join(', ')}.${unconf ? ' Деякі типи номерів без підтвердженої наявності — уточніть «Вільних» у готелі.' : ''}` : (rooms.length ? `Додано номерів: ${rooms.length}.` : 'Усі вже розселені.');
        return redraw();
      }
      if ('hadd' in ds && h) {
        const tp = H.roomTypes(h)[+document.getElementById('hnewtype').value]; if (!tp) return;
        const n = s.rooms.filter(r => r.hotel === h.id && r.type === tp.type).length;
        if (tp.available != null && n >= tp.available) { note = `Вільних номерів «${tp.type}» більше немає (${tp.available}).`; return redraw(); }
        if (tp.available == null) { note = `Наявність «${tp.type}» не підтверджено — номер додано, але уточніть його в готелі.`; }
        await api.save('rooms', { id: uid(), hotel: h.id, type: tp.type, capacity: String(tp.capacity), price: String(tp.price), occupants: [] }); return redraw();
      }
      if (ds.hdelroom) { await api.remove('rooms', ds.hdelroom); return redraw(); }
      if ('hclear' in ds && h) {
        if (t.dataset.armed !== '1') { t.dataset.armed = '1'; t.textContent = 'Точно очистити?'; return; }
        for (const r of s.rooms.filter(r => r.hotel === h.id)) await api.remove('rooms', r.id);
        note = 'Розселення очищено.'; return redraw();
      }
      if ('hexport' in ds) {
        // Запит у форматі скіла hotel-rooming (example-request.json); hotel-picker приймає ті самі критерії.
        const c = crit(s), t0 = s.trip || {};
        const req = { trip: t0.name || '', place: c.city || '', checkin: t0.start || '', checkout: t0.end || '', max_per_room: c.perRoom, group_size: c.group,
          min_rating: c.minRating || undefined, max_distance_km: c.maxDist || undefined, max_price_per_night: c.maxPrice || undefined, need_parking: H.yes(c.parking), sort_by: c.sort === 'score' ? 'distance' : c.sort,
          people: s.people.map(p => ({ name: p.name, gender: H.gk(p) === '?' ? null : H.gk(p), ...(H.yes(p.single) ? { single: true } : {}), ...(p.roommate ? { roommate: s.people.find(x => x.id === p.roommate)?.name } : {}) })),
          hotels: [], note: 'Знайди готелі (hotel-picker / hotel-rooming), заповни hotels[] і поверни JSON для імпорту в TripOrganizer. Стать, якої немає, уточни в користувача — не вгадуй за іменем.' };
        try { await navigator.clipboard.writeText(JSON.stringify(req, null, 2)); note = 'Запит скопійовано. Вставте його в Claude Code зі скілом hotel-rooming або hotel-picker — результат (hotels[]) імпортуйте кнопкою «Імпорт JSON».'; }
        catch { note = 'Не вдалося скопіювати: браузер заборонив доступ до буфера.'; }
        return redraw();
      }
      if ('himport' in ds) openForm({
        title: 'Імпорт готелів із JSON', isNew: true, item: {},
        fields: [{ k: 'json', l: 'Вставте JSON: масив готелів або запит у форматі скіла hotel-rooming (поле hotels)', t: 'area' }],
        onSave: async v => {
          let data; try { data = JSON.parse(v.json); } catch { note = 'Не вдалося прочитати JSON — перевірте формат.'; view = 'search'; return redraw(); }
          const list = Array.isArray(data) ? data : Array.isArray(data?.hotels) ? data.hotels : [];
          let n = 0;
          for (const x of list.slice(0, 50)) {
            if (!x || !x.name) continue;
            const sc = x.reviewScores || {}, str = v => v == null ? '' : String(v);
            await api.save('hotels', {
              id: uid(), name: String(x.name).slice(0, 120), city: str(x.city || s.hsearch.city), address: str(x.address), stars: str(x.stars),
              distance_km: str(x.distance_km), parking: x.parking === true ? 'Так' : x.parking === false ? 'Ні' : 'Невідомо',
              rating: str(x.rating), reviews: str(x.reviewsCount ?? x.reviews), wifi: str(sc.wifi), clean: str(sc.cleanliness), quiet: str(sc.quiet), work: str(sc.workspace), loc: str(sc.location),
              complaints: Array.isArray(x.recentComplaints) ? x.recentComplaints.join(', ') : str(x.complaints), checkin: str(x.checkin), checkout: str(x.checkout), status: 'Варіант',
              link: /^https:\/\//.test(x.link || x.url || '') ? (x.link || x.url) : '', note: str(x.contacts),
              rooms: (Array.isArray(x.rooms) ? x.rooms : []).slice(0, 12).map(r => ({ type: str(r.type).slice(0, 80), capacity: str(r.capacity), price: str(r.price), available: str(r.available) }))
            }); n++;
          }
          note = ''; view = 'search'; redraw();
        }
      });
    });
    main.addEventListener('dragstart', e => { const el = e.target.closest?.('[data-hpid]'); if (el) { e.dataTransfer.setData('text/x-person', el.dataset.hpid); e.dataTransfer.effectAllowed = 'move'; } });
    main.addEventListener('dragover', e => { const el = e.target.closest('[data-hdrop]'); if (el && e.dataTransfer.types.includes('text/x-person')) { e.preventDefault(); el.classList.add('over'); } });
    main.addEventListener('dragleave', e => { const el = e.target.closest('[data-hdrop]'); if (el && !el.contains(e.relatedTarget)) el.classList.remove('over'); });
    main.addEventListener('drop', e => { const el = e.target.closest('[data-hdrop]'); const pid = e.dataTransfer.getData('text/x-person'); if (!el || !pid) return; e.preventDefault(); move(pid, el.dataset.hdrop); });
  }
};
