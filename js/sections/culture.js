// Розділ «Програма» — блок «Культурно-масова програма» (автор блоку — Valentyn).
// Специфікація: docs/blocks/kultprogram/SPEC.md. Логіка — js/culture/logic.js.
// Харчування веде окремий розділ: тут лише показуємо його прийоми їжі в бланку дня.
import { esc, money, fdate, uid, ui } from '../util.js';
import { openForm } from '../form.js';
import * as K from '../culture/logic.js';
import { markOwn, linkNote } from '../trip.js';

let draft = {}, note = '', ctl = null;
const hrs = h => (h % 1 ? h.toFixed(1).replace('.', ',') : h) + ' год';
const lang = l => l.map(x => K.LANGS[x] || x).join(', ');

function form(b) {
  const inp = (k, l, v, t = 'text', extra = '') => `<label>${l}<input data-kb="${k}" id="kb-${k}" type="${t}" value="${esc(v)}" ${extra}></label>`;
  const uniq = f => [...new Set(K.catalog.locs.map(l => f === 'country' ? l.country_name : l[f]))];
  return `<section class="card kform-wrap"><div class="kform">
    ${inp('country', 'Країна', b.country, 'text', 'list="kdl-country"')}${inp('region', 'Область', b.region, 'text', 'list="kdl-region"')}
    ${inp('city', 'Місто', b.city, 'text', 'list="kdl-city" placeholder="Напр., Львів"')}${inp('start', 'Перший день', b.start, 'date')}
    ${inp('days', 'Днів', b.days, 'number', 'min="1" max="14"')}${inp('people', 'Людей', b.people, 'number', 'min="1"')}
    ${inp('budget', 'Бюджет на особу, ₴', b.budget, 'number', 'min="0" step="50"')}${inp('hours', 'Годин на день', b.hours, 'number', 'min="1" max="12" step="0.5"')}
    <label>Мова групи<select data-kb="lang" id="kb-lang">${[['any', 'Будь-яка'], ['uk', 'Українська'], ['en', 'Англійська']].map(([v, l]) => `<option value="${v}"${b.lang === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
  </div>
  <div class="kcats" role="group" aria-label="Інтереси">${Object.entries(K.CATS).map(([k, v]) => `<button class="kchip" data-kcat="${k}" aria-pressed="${b.cats.includes(k)}" data-write>${v}</button>`).join('')}</div>
  <div class="actions"><button class="primary" data-kfind data-write>Знайти</button>${ctl ? '<button class="ghost" data-kstop>Зупинити</button>' : ''}<button data-kauto data-write>Зібрати автоматично</button><button class="ghost" data-kown data-write>+ Свій варіант</button><span class="sp"></span><button class="ghost" data-kclear data-write>Очистити програму</button></div>
  ${linkNote(b.own, [['place', 'місто', b.city || '—'], ['dates', 'дати', `${b.start || '—'}, ${b.days} дн.`], ['people', 'кількість людей', b.people]], 'data-kreset')}
  ${note ? `<p class="muted" id="knote" style="margin:0">${esc(note)}</p>` : ''}
  ${['country', 'region', 'city'].map(f => `<datalist id="kdl-${f}">${uniq(f).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`).join('')}</section>`;
}

function cards(s, b) {
  if (!K.catalog.ready) return '<p class="muted">Завантажую каталог…</p>';
  const err = K.catalog.error ? `<div class="alert soft">${esc(K.catalog.error)}</div>` : '';
  if (!b.city.trim()) return err + ui.empty('<b>Вкажіть місто</b><br>Виберіть із підказок або впишіть будь-який населений пункт.');
  const here = K.placeActs(s, b), list = here.filter(a => !b.cats.length || b.cats.includes(a.cat));
  if (!here.length) return err + ui.empty(`<b>У каталозі поки немає варіантів для «${esc(b.city)}»</b><br>Натисніть «Знайти», щоб Claude підібрав реальні місця, або додайте свій варіант.`);
  if (!list.length) return err + '<p class="muted">Під вибрані інтереси варіантів немає. Позначте інші інтереси.</p>';
  list.sort((x, y) => K.problems(x, b).length - K.problems(y, b).length || K.perHead(x, b.people) - K.perHead(y, b.people));
  const fit = list.filter(a => !K.problems(a, b).length).length;
  return err + `<p class="muted" style="margin:0 0 10px"><b>${fit}</b> підходять із ${list.length}</p><div class="kcards">${list.map(a => {
    const pr = K.problems(a, b), on = b.sel.includes(a.id);
    return `<article class="kcard${on ? ' on' : ''}${pr.length && !on ? ' off' : ''}"><span class="kcat">${K.CATS[a.cat] || ''}${a.source === 'manager' ? ' · <span class="tag">свій варіант</span>' : ''}${a.source === 'ai' ? ' · <span class="tag mid">підібрав Claude, ціни перевірити</span>' : ''}</span>
      <h3>${esc(a.name)}</h3>${a.d ? `<p>${esc(a.d)}</p>` : ''}
      <div class="kmeta"><span><b>${hrs(a.dur)}</b></span><span><b>${money(K.perHead(a, b.people))}</b> / ос.</span><span>до ${a.max} ос.</span><span>${esc(lang(a.lang))}</span></div>
      ${pr.length ? `<span class="why">Не підходить: ${esc(pr.join(', '))}</span>` : ''}
      <div class="actions"><button class="${on ? '' : 'primary '}sm" data-ksel="${esc(a.id)}" data-write>${on ? 'У програмі ✓' : 'Додати'}</button>${a.source !== 'catalog' ? `<button class="ghost sm" data-kdel="${esc(a.id)}" data-write>Видалити</button>` : ''}</div></article>`;
  }).join('')}</div>`;
}

function plan(s, b) {
  const { items, days, over } = K.schedule(s, b);
  const where = [b.city, b.region, b.country].filter(x => String(x).trim()).join(', ');
  let html = `<div class="ptitle"><h3>${esc(b.city || 'Місто не вказано')} · ${b.days} дн.</h3><p class="muted">${esc(where)} · ${b.people} ос. · бюджет ${money(b.budget)} на особу · до ${b.hours} год на день</p></div>`;
  if (!items.length) return html + '<p class="muted">Поки порожньо. Додайте варіанти зі списку або натисніть «Зібрати автоматично».</p>';
  html += days.map((d, i) => {
    const date = K.dayDate(b, i), meals = date ? s.food.filter(m => m.date === date) : [];
    let t = 10; const rows = d.items.map(a => { const st = K.hhmm(t); t += a.dur + 0.5; return { time: st, a }; }).concat(meals.map(m => ({ time: m.time || '', m })));
    rows.sort((x, y) => x.time.localeCompare(y.time));
    const h = d.items.reduce((x, a) => x + a.dur, 0), dp = d.items.reduce((x, a) => x + K.perHead(a, b.people), 0), long = d.items.length && d.used - 0.5 > b.hours;
    return `<section class="blank"><header><h4>День ${i + 1}</h4><span>${date ? esc(fdate(date)) : ''}</span></header>
      ${rows.length ? rows.map(r => r.a ? `<div class="slot"><time>${r.time}</time><span>${esc(r.a.name)}<small>${hrs(r.a.dur)} · ${money(K.perHead(r.a, b.people))}/ос.</small></span><span class="mv">${i > 0 ? `<button class="ghost sm" aria-label="На день раніше" data-kmv="${esc(r.a.id)}:${i - 1}" data-write>‹</button>` : ''}${i < b.days - 1 ? `<button class="ghost sm" aria-label="На день пізніше" data-kmv="${esc(r.a.id)}:${i + 1}" data-write>›</button>` : ''}<button class="ghost sm" aria-label="Прибрати" data-krm="${esc(r.a.id)}" data-write>×</button></span></div>`
        : `<div class="slot food"><time>${esc(r.time || '—')}</time><span>${esc(r.m.meal)} · ${esc(r.m.place)}<small>з розділу «Харчування»</small></span></div>`).join('') : '<p class="muted">Вільний день</p>'}
      <footer><span>${hrs(h)} з ${b.hours} год${long ? ' <span class="pill bad">перебір за часом</span>' : ''}<br>${money(dp)} / ос. · ${money(dp * b.people)} група</span>${d.items.length ? `<button class="ghost sm" data-kcopy="${i}">Копіювати день</button>` : ''}</footer></section>`;
  }).join('');
  if (over.length) html += `<section class="blank"><header><h4 class="warn">Не вміщується за часом</h4></header>${over.map(a => `<div class="slot"><time>—</time><span>${esc(a.name)}</span><button class="ghost sm" data-krm="${esc(a.id)}" aria-label="Прибрати" data-write>×</button></div>`).join('')}</section>`;
  const ph = items.reduce((x, a) => x + K.perHead(a, b.people), 0), time = items.reduce((x, a) => x + a.dur, 0), st = K.budgetState(ph, b.budget);
  const pill = st === 'ok' ? '<span class="pill ok">у бюджеті</span>' : st === 'edge' ? '<span class="pill mid">на межі</span>' : `<span class="pill bad">перевищення ${money(ph - b.budget)}</span>`;
  return html + `<div class="ktotals"><span>Активностей</span><b>${items.length}</b><span>Часу загалом</span><b>${hrs(time)}</b><span>На особу</span><b>${money(ph)} ${pill}</b><span>Разом на групу</span><b class="price">${money(ph * b.people)}</b></div>
    <div class="actions"><button class="ghost sm" data-kcopyall>Копіювати всю програму</button><span class="muted" style="font-size:13px">Ціни орієнтовні; харчування не входить.</span></div>`;
}

function dayText(s, b, i) {
  const { days } = K.schedule(s, b), d = days[i]; if (!d) return '';
  const date = K.dayDate(b, i); let t = 10;
  let out = `День ${i + 1}${date ? ' (' + fdate(date) + ')' : ''}, ${b.city}, ${b.people} ос.\n`;
  d.items.forEach(a => { out += `  ${K.hhmm(t)}  ${a.name} (${hrs(a.dur)})\n`; t += a.dur + 0.5; });
  const dp = d.items.reduce((x, a) => x + K.perHead(a, b.people), 0);
  return out + `На особу: ${money(dp)}, на групу: ${money(dp * b.people)}\n`;
}

export default {
  id: 'program', title: 'Програма', coll: 'culture_acts', item: 'варіант',
  icon: 'M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z',
  fields: [],
  count: s => K.brief(s).sel.length,
  render(s) {
    const b = K.brief(s, draft);
    return ui.head('Культурно-масова програма', 'Музеї, екскурсії, виставки, лекції, театр і майстер-класи: підбір, бланк на кожен день і кошторис.', '') +
      form(b) + `<div class="kgrid"><div id="kcards">${cards(s, b)}</div><div id="kplan" class="card">${plan(s, b)}</div></div>`;
  },
  bind(main, api) {
    const s = api.state;
    K.loadCatalog().then(() => api.refresh());
    const b = () => K.brief(s, draft);
    // Змінене в розділі поле «відв'язується» від поїздки (own), решта й далі йде за налаштуваннями поїздки.
    const put = async patch => { const v = { ...markOwn(s.culture, draft, K.LINKS, b()), ...patch }; draft = {}; await api.saveMeta('culture', v); };
    const partial = () => { const c = document.getElementById('kcards'), p = document.getElementById('kplan'); if (c) c.innerHTML = cards(s, b()); if (p) p.innerHTML = plan(s, b()); };
    main.addEventListener('input', e => {
      const k = e.target.dataset?.kb; if (!k) return;
      draft[k] = e.target.value;
      if (k === 'city') {
        const loc = K.locOf(e.target.value), reg = document.getElementById('kb-region'), cn = document.getElementById('kb-country');
        const known = v => K.catalog.locs.some(l => l.region === v);
        if (loc) {
          if (!reg.value.trim() || known(reg.value)) reg.value = draft.region = loc.region;
          if (!cn.value.trim()) cn.value = draft.country = loc.country_name;
        } else if (known(reg.value)) reg.value = draft.region = '';
      }
      partial();
    });
    main.addEventListener('change', e => { if (e.target.dataset?.kb) put({}); });
    const copy = async (txt, ok) => { try { await navigator.clipboard.writeText(txt); note = ok; } catch { note = 'Не вдалося скопіювати: браузер заборонив доступ до буфера.'; } api.refresh(); };
    main.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      const ds = t.dataset, cur = b();
      if (ds.kreset) { const own = { ...(s.culture.own || {}) }; delete own[ds.kreset]; draft = {}; return api.saveMeta('culture', { ...s.culture, own }); }
      if (ds.kcat) { const cats = cur.cats.includes(ds.kcat) ? cur.cats.filter(c => c !== ds.kcat) : [...cur.cats, ds.kcat]; return put({ cats }); }
      if (ds.ksel) { const on = cur.sel.includes(ds.ksel); const pin = { ...cur.pin }; if (on) delete pin[ds.ksel]; return put({ sel: on ? cur.sel.filter(x => x !== ds.ksel) : [...cur.sel, ds.ksel], pin }); }
      if (ds.krm) { const pin = { ...cur.pin }; delete pin[ds.krm]; return put({ sel: cur.sel.filter(x => x !== ds.krm), pin }); }
      if (ds.kmv) { const [id, d] = ds.kmv.split(':'); return put({ pin: { ...cur.pin, [id]: +d } }); }
      if ('kauto' in ds) return put({ sel: K.auto(s, cur), pin: {} });
      if ('kclear' in ds) return put({ sel: [], pin: {} });
      if (ds.kdel) { await api.remove('culture_acts', ds.kdel); return put({ sel: cur.sel.filter(x => x !== ds.kdel) }); }
      if (ds.kcopy) return copy(dayText(s, cur, +ds.kcopy), `День ${+ds.kcopy + 1} скопійовано.`);
      if ('kcopyall' in ds) return copy(cur.days ? Array.from({ length: cur.days }, (_, i) => dayText(s, cur, i)).join('\n') + '\n(ціни орієнтовні; харчування до програми не входить)' : '', 'Усю програму скопійовано.');
      if ('kstop' in ds) { ctl?.abort(); return; }
      if ('kown' in ds) {
        if (!cur.city.trim()) { note = 'Спершу вкажіть місто.'; return api.refresh(); }
        return openForm({
          title: 'Свій варіант для «' + cur.city + '»', isNew: true, item: { cat: K.CATS.tour, dur: '1.5', max: '30' },
          fields: [{ k: 'name', l: 'Назва', req: 1 }, { k: 'cat', l: 'Категорія', t: 'select', o: Object.values(K.CATS) }, { k: 'dur', l: 'Тривалість, год', t: 'number' }, { k: 'price', l: 'Квиток на особу, ₴', t: 'number' }, { k: 'group', l: 'За групу (гід, лектор), ₴', t: 'number' }, { k: 'max', l: 'Макс. група', t: 'number' }, { k: 'd', l: 'Опис', t: 'area' }],
          onSave: async v => {
            const id = 'own-' + uid(), cat = Object.keys(K.CATS).find(k => K.CATS[k] === v.cat) || 'tour';
            await api.save('culture_acts', { id, source: 'manager', moderation: 'pending', place: K.norm(cur.city), cat, name: v.name, d: v.d || 'Додано вручну.', dur: String(Math.max(0.5, +v.dur || 1)), price: v.price || '0', group: v.group || '0', max: String(Math.max(1, +v.max || 1)), lang: ['uk', 'en'] });
            await put({ sel: [...cur.sel, id] });
          }
        });
      }
      if ('kfind' in ds) find(cur);
    });

    // «Знайти»: каталог показано одразу, а Claude (можливість сторінки sample) шукає реальні місця для введеної локації.
    const ERR = { not_granted: 'Доступ до Claude не дозволено — показано лише каталог.', sampling_disabled: 'Claude недоступний для цього облікового запису — показано лише каталог.', rate_limited: 'Забагато запитів. Спробуйте ще раз за хвилину.', invalid_json: 'Claude відповів у неочікуваному форматі. Натисніть «Знайти» ще раз.', session_expired: 'Потрібно знову увійти в Claude.' };
    async function find(cur) {
      if (!cur.city.trim()) { note = 'Вкажіть місто, і я знайду варіанти.'; return api.refresh(); }
      const where = [cur.city, cur.region, cur.country].filter(x => String(x).trim()).join(', ');
      let sample = null;
      try { sample = window.claude ? await window.claude.use('sample') : null; } catch { sample = null; }
      if (!sample) { note = `Показано варіанти з каталогу (${K.placeActs(s, cur).length}). Пошук через Claude працює, коли сторінку відкрито в Claude.`; return api.refresh(); }
      const cats = (cur.cats.length ? cur.cats : Object.keys(K.CATS)).map(k => `${k} (${K.CATS[k]})`).join(', ');
      const known = K.placeActs(s, cur).map(a => a.name).join('; ') || 'немає';
      const prompt = `Ти допомагаєш менеджеру корпоративних заходів зібрати культурну програму, щоб група дізналася історію й культуру місця.
Місце: ${where}. Група: ${cur.people} ос. Днів: ${cur.days}. Бюджет на особу на всю програму: ${cur.budget} грн. Мова групи: ${cur.lang === 'any' ? 'будь-яка' : cur.lang === 'uk' ? 'українська' : 'англійська'}.
Інтереси (категорії): ${cats}.
Уже є в добірці, не повторюй: ${known}.
Запропонуй 8 реально існуючих місць або регулярних форматів (музеї, екскурсії, виставки, лекції, театр, майстер-класи) саме в цьому місці. Харчування й ресторани не пропонуй. Якщо місце маленьке, можна додати найближчі пам'ятки до 40 км і написати це в описі.
Ціни оціни приблизно в гривнях: price_per_person — квиток на особу, price_per_group — гід або лектор на всю групу.
Відповідай лише JSON-масивом об'єктів виду:
{"name":"...","category":"museum|tour|exhibit|lecture|theatre|craft","description":"одне речення українською","duration_hours":2,"price_per_person":150,"price_per_group":1500,"max_group_size":30,"languages":["uk","en"]}`;
      ctl = new AbortController(); note = `Шукаю варіанти для «${where}»…`; api.refresh();
      try {
        const res = await sample.json(prompt, { signal: ctl.signal });
        if (!Array.isArray(res)) throw { code: 'invalid_json' };
        const place = K.norm(cur.city);
        for (const a of s.culture_acts.filter(a => a.source === 'ai' && a.place === place && !cur.sel.includes(a.id))) await api.remove('culture_acts', a.id);
        let n = 0;
        for (const r of res.slice(0, 12)) {
          if (!r || !r.name) continue;
          const lg = (Array.isArray(r.languages) ? r.languages : ['uk']).map(String).filter(l => l === 'uk' || l === 'en').slice(0, 2);
          await api.save('culture_acts', { id: 'ai-' + uid(), source: 'ai', moderation: 'pending', place, cat: K.CATS[r.category] ? r.category : 'tour', name: String(r.name).slice(0, 120), d: String(r.description || '').slice(0, 300),
            dur: String(Math.min(8, Math.max(0.5, Math.round((+r.duration_hours || 1.5) * 2) / 2))), price: String(Math.max(0, Math.round(+r.price_per_person || 0))), group: String(Math.max(0, Math.round(+r.price_per_group || 0))), max: String(Math.max(1, Math.round(+r.max_group_size || 30))), lang: lg.length ? lg : ['uk'] });
          n++;
        }
        note = `Claude підібрав для «${where}» варіантів: ${n}. Вони позначені синьою міткою, ціни орієнтовні — уточніть перед бронюванням.`;
      } catch (e) { note = e?.code === 'cancelled' ? 'Пошук зупинено.' : ERR[e?.code] || 'Пошук не вдався. Спробуйте ще раз.'; }
      finally { ctl = null; api.refresh(); }
    }
  }
};
