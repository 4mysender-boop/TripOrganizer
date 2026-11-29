// Розділ «Харчування» — блок скіла .claude/skills/trip-dining.
// Анкети вподобань учасників, план прийомів їжі по днях, бюджет проти добових,
// обмін даними зі скілом: «Дані для скіла» → Claude Code + trip-dining → «Імпорт плану».
import { esc, num, money, badge, short, fdate, uid, ui } from '../util.js';
import { openForm } from '../form.js';
import { tripInfo } from '../trip.js';

const ALLERGENS = ['Горіхи', 'Арахіс', 'Глютен', 'Лактоза', 'Яйця', 'Риба', 'Морепродукти', 'Соя', 'Кунжут', 'Селера', 'Гірчиця'];
const DIETS = ['Їм усе', 'Вегетаріанське', 'Веганське', 'Пескетаріанське', 'Халяль', 'Кошер', 'Без свинини', 'Кето'];
const CUISINES = ['Місцева', 'Італійська', 'Азійська', 'Грузинська', 'Середземноморська', 'Бургери / стейки'];
const MEALS = ['Сніданок', 'Обід', 'Вечеря', 'Ділова вечеря', 'Перекус'];
const SLOT = { breakfast: 'Сніданок', lunch: 'Обід', dinner: 'Вечеря', business_dinner: 'Ділова вечеря', snack: 'Перекус' };
const DIET_EN = { 'Їм усе': 'omnivore', 'Вегетаріанське': 'vegetarian', 'Веганське': 'vegan', 'Пескетаріанське': 'pescatarian', 'Халяль': 'halal', 'Кошер': 'kosher', 'Без свинини': 'no_pork', 'Кето': 'keto' };
const PREF_FIELDS = [
  { k: 'allergies', l: 'Алергії та непереносимості (жорсткі обмеження)', t: 'multi', o: ALLERGENS },
  { k: 'severity', l: 'Наскільки серйозно', t: 'select', o: ['', 'Не можна навіть слідів', 'Не можна як інгредієнт'] },
  { k: 'dietType', l: 'Тип харчування', t: 'select', o: DIETS },
  { k: 'diet', l: 'Інші обмеження' },
  { k: 'cuisines', l: 'Улюблені кухні', t: 'multi', o: CUISINES },
  { k: 'dislikes', l: 'Чого не люблю' },
  { k: 'spice', l: 'Гострота', t: 'select', o: ['', 'Не гостро', 'Помірно', 'Люблю гостре'] },
  { k: 'breakfast', l: 'Сніданок', t: 'select', o: ['', 'Ситний', 'Легкий', 'Лише кава', 'Пропускаю'] },
  { k: 'lunchFormat', l: 'Формат обіду', t: 'select', o: ['', 'Швидко (≤ 30 хв)', 'Можна посидіти'] },
  { k: 'tier', l: 'Рівень закладів', t: 'select', o: ['', '$', '$$', '$$$'] },
  { k: 'maxWalk', l: 'Готовий іти пішки, хв', t: 'number' }
];
/** Адреса житла: вписана вручну, інакше — з першого обраного готелю, інакше — центр міста поїздки. */
export function anchor(s) {
  const dn = s.dining || {}, t = tripInfo(s);
  if ((dn.hotelAddress || '').trim()) return { text: dn.hotelAddress, from: 'вказано вручну' };
  const h = s.hotels.filter(x => x.status && x.status !== 'Варіант').sort((a, b) => (a.checkin || '9').localeCompare(b.checkin || '9'))[0];
  if (h) return { text: [h.address, h.city].filter(Boolean).join(', ') || h.name, from: 'з обраного готелю «' + h.name + '»' };
  return { text: t.city ? 'центр міста ' + t.city : '', from: 'з налаштувань поїздки' };
}
const SET_FIELDS = [
  { k: 'perDiem', l: 'Добові на харчування, на особу на день', t: 'number' }, { k: 'currency', l: 'Валюта добових' },
  { k: 'hotelAddress', l: 'Адреса житла (порожньо — береться з обраного готелю)' }, { k: 'officeAddress', l: 'Адреса офісу / місця подій' },
  { k: 'breakfastIncluded', l: 'Сніданок у готелі включено', t: 'select', o: ['Ні', 'Так'] }
];

let view = 'plan', note = '', busy = false;

/** Жорсткі обмеження людини — мають пріоритет над усім (правило скіла). */
export const hard = p => [...(p.allergies || []).map(a => `алергія: ${a.toLowerCase()}${p.severity === 'Не можна навіть слідів' ? ' (навіть сліди)' : ''}`), p.dietType && p.dietType !== 'Їм усе' ? p.dietType.toLowerCase() : '', p.diet].filter(Boolean);
const soft = p => [...(p.cuisines || []).map(c => c.toLowerCase() + ' кухня'), p.spice, p.breakfast && 'сніданок: ' + p.breakfast.toLowerCase(), p.lunchFormat && 'обід: ' + p.lunchFormat.toLowerCase(), p.dislikes && 'не любить: ' + p.dislikes, p.tier].filter(Boolean);

function tripDays(s) { return tripInfo(s).days || Math.max(1, new Set(s.food.map(m => m.date).filter(Boolean)).size); }

/** Дані для скіла trip-dining: поїздка, опорні точки, анкети у форматі preferences-form.md. */
function skillInput(s) {
  const t = s.trip || {}, dn = s.dining || {}, ti = tripInfo(s), home = anchor(s);
  return {
    request: 'Склади план харчування за скілом trip-dining і поверни лише JSON за output-schema.json. participant_id залиш такими, як тут.',
    trip: { name: t.name, city: ti.city, country: ti.country, route: t.dest, start_date: t.start, end_date: t.end, per_diem: { amount: num(dn.perDiem), currency: dn.currency || 'UAH' }, breakfast_included: dn.breakfastIncluded === 'Так',
      anchors: [home.text && { type: 'hotel', label: 'Житло', address: home.text }, dn.officeAddress && { type: 'office', label: 'Офіс / події', address: dn.officeAddress }].filter(Boolean),
      hotels: s.hotels.filter(h => h.status && h.status !== 'Варіант').map(h => ({ name: h.name, city: h.city, address: h.address, checkin: h.checkin, checkout: h.checkout })) },
    participants: s.people.map(p => ({
      participant_id: p.id, name: p.name,
      hard_restrictions: { allergies: (p.allergies || []).map(a => ({ allergen: a, severity: p.severity === 'Не можна навіть слідів' ? 'trace' : 'ingredient' })), diet: DIET_EN[p.dietType] || 'omnivore', other: p.diet ? [p.diet] : [] },
      preferences: { cuisines_liked: p.cuisines || [], dislikes: p.dislikes ? [p.dislikes] : [], spice_level: p.spice || '', breakfast: p.breakfast || '', lunch_format: p.lunchFormat || '' },
      budget: { tier: p.tier || '' }, max_walk_minutes: num(p.maxWalk) || null
    }))
  };
}

/** Імпорт плану у форматі output-schema.json скіла trip-dining. */
async function importPlan(data, api) {
  const s = api.state, ids = new Set(s.people.map(p => p.id)), str = v => v == null ? '' : String(v);
  let n = 0;
  for (const day of (Array.isArray(data?.days) ? data.days : []).slice(0, 31)) for (const m of (Array.isArray(day?.meals) ? day.meals : []).slice(0, 8)) {
    const opts = (Array.isArray(m.options) ? m.options : []).slice().sort((a, b) => (a.rank || 9) - (b.rank || 9)), o = opts[0] || {}, v = o.venue || {};
    const guests = (Array.isArray(m.participant_ids) ? m.participant_ids : []).map(String).filter(id => ids.has(id));
    const menu = (Array.isArray(o.menu) ? o.menu : []).map(x => `${s.people.find(p => p.id === x.participant_id)?.name || x.participant_id}: ${(x.items || []).map(i => i.dish + (i.allergens?.length ? ` [${i.allergens.join(', ')}]` : '')).join(', ')}${x.note ? ' — ' + x.note : ''}`);
    const mids = (Array.isArray(o.menu) ? o.menu : []).map(x => (x.items || []).reduce((a, i) => a + (num(i.price_min) + num(i.price_max || i.price_min)) / 2, 0)).filter(Boolean);
    await api.save('food', {
      id: uid(), date: str(day.date), time: str(m.time), meal: SLOT[m.slot] || 'Обід', place: str(v.name || 'Заклад').slice(0, 120), address: str(v.address), cuisine: str(v.cuisine),
      tier: ['$', '$$', '$$$'].includes(v.price_tier) ? v.price_tier : '', walk: str(v.walk_minutes), verified: v.verified ? 'Так' : 'Ні', reservation: v.reservation_required ? 'Так' : 'Ні',
      covers: (Array.isArray(v.covers_restrictions) ? v.covers_restrictions : []).join(', '), alt: opts.slice(1).map(x => x.venue?.name).filter(Boolean).join('; '),
      link: /^https:\/\//.test(v.source || '') ? v.source : '', menu: menu.join('\n'), cost: mids.length ? String(Math.round(mids.reduce((a, b) => a + b, 0) / mids.length)) : '',
      status: 'Заплановано', guests: guests.length ? guests : s.people.map(p => p.id), note: ''
    }); n++;
  }
  const dn = s.dining || {};
  await api.saveMeta('dining', { ...dn, tips: (Array.isArray(data?.tips) ? data.tips : dn.tips || []).map(String).slice(0, 20), warnings: (Array.isArray(data?.warnings) ? data.warnings : []).map(String).slice(0, 20) });
  return n;
}

function planView(s, d) {
  const dn = s.dining || {};
  const extra = (dn.warnings || []).length ? `<div class="alert"><b>Застереження зі скіла:</b> ${esc(dn.warnings.join('; '))}</div>` : '';
  return extra + (s.food.length ? ui.days(s.food, l => `<div class="tl">${l.map(m => {
    const need = (m.guests || []).map(d.P).filter(p => p && hard(p).length);
    return `<div class="t">${esc(m.time || '—')}</div><article class="card"><header><div><h3>${esc(m.meal)} · ${esc(m.place)}</h3><p class="muted" style="margin:4px 0 0">${[m.cuisine, m.tier, m.walk && `≈ ${m.walk} хв пішки`, m.address].filter(Boolean).map(esc).join(' · ')}</p></div><div class="actions">${m.verified === 'Ні' ? '<span class="tag warn">не перевірено</span>' : ''}${badge(m.status)}</div></header>
      <p class="muted" style="margin:0">${(m.guests || []).length} ос. · ${num(m.cost) ? money(num(m.cost)) + ' з особи' : 'без окремих витрат'}${m.reservation === 'Так' ? ' · потрібне бронювання' : ''}</p>
      ${need.length ? `<p style="margin:0;font-size:14px"><b>Врахувати:</b> ${esc(need.map(p => `${p.name} — ${hard(p).join(', ')}`).join('; '))}${m.covers ? `<br><span class="muted">Заклад закриває: ${esc(m.covers)}</span>` : ''}</p>` : ''}
      ${m.menu ? `<details><summary>Орієнтовне меню</summary><p style="white-space:pre-line;margin:6px 0 0;font-size:14px">${esc(m.menu)}</p></details>` : ''}
      ${m.alt ? `<p class="muted" style="margin:0;font-size:13px">Запасні варіанти: ${esc(m.alt)}</p>` : ''}
      <div class="actions">${/^https:\/\//.test(m.link || '') ? `<a href="${esc(m.link)}" target="_blank" rel="noopener">Джерело</a>` : ''}<span class="sp"></span>${ui.editBtn('food', m.id)}</div></article>`;
  }).join('')}</div>`) : ui.empty('Прийомів їжі поки немає. Додайте вручну, імпортуйте план зі скіла trip-dining або натисніть «Скласти з Claude».'))
    + ((dn.tips || []).length ? `<section class="card" style="margin-top:16px"><h3>Поради по місту</h3><ul class="todo">${dn.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '');
}

function prefsView(s) {
  const filled = s.people.filter(p => p.dietType || (p.allergies || []).length).length;
  return `<p class="muted" style="margin:0 0 12px">Анкети заповнено: <b>${filled} з ${s.people.length}</b>. Алергії й дієти — жорсткі вимоги; вподобання враховуються за можливості. Медичних подробиць не потрібно — достатньо «алергія на горіхи».</p>` +
    (s.people.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Учасник</th><th>Жорсткі обмеження</th><th>Вподобання</th><th></th></tr></thead><tbody>${s.people.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${hard(p).length ? esc(hard(p).join(', ')) : '<span class="muted">немає</span>'}</td><td>${esc(soft(p).join(', '))}</td><td><button class="ghost sm" data-fpref="${esc(p.id)}" data-write>Анкета</button></td></tr>`).join('')}</tbody></table></div>` : ui.empty('Спершу додайте людей у розділі «Команда».'));
}

function budgetView(s, d) {
  const dn = s.dining || {}, pd = num(dn.perDiem), cur = dn.currency || 'UAH', days = tripDays(s), c = d.costs();
  return `<div class="actions" style="margin-bottom:12px"><p class="muted" style="margin:0">Добові: <b>${pd ? money(pd) : 'не вказано'}</b> на особу на день${cur !== 'UAH' ? ` (${esc(cur)})` : ''} · днів: ${days}${dn.breakfastIncluded === 'Так' ? ' · сніданок у готелі включено' : ''}<br>Житло: ${esc(anchor(s).text || 'не вказано')} <span class="muted">(${esc(anchor(s).from)})</span></p><span class="sp"></span><button class="ghost sm" data-fset data-write>Налаштування</button></div>` +
    `<div class="scroll"><table class="stack"><thead><tr><th>Учасник</th><th class="n">На харчування</th><th class="n">На день</th><th class="n">Добові</th><th class="n">Різниця</th></tr></thead><tbody>${s.people.map(p => {
      const tot = c[p.id].f, per = tot / days, diff = pd ? pd - per : null;
      return `<tr><td><b>${esc(p.name)}</b></td><td class="n">${money(tot)}</td><td class="n">${money(per)}</td><td class="n">${pd ? money(pd) : '—'}</td><td class="n${diff != null && diff < 0 ? ' warn' : ''}">${diff == null ? '—' : (diff < 0 ? 'перевищення ' : '') + money(Math.abs(diff))}</td></tr>`;
    }).join('')}</tbody></table></div><p class="muted" style="font-size:13px">Орієнтовний розподіл добових: сніданок ~20%, обід ~35%, вечеря ~45%. Алкоголь у бюджет не входить.</p>`;
}

export default {
  id: 'food', title: 'Харчування', coll: 'food', item: 'прийом їжі',
  icon: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8',
  fields: [
    { k: 'meal', l: 'Що', t: 'select', o: MEALS }, { k: 'place', l: 'Заклад (або тип закладу)', req: 1 },
    { k: 'date', l: 'Дата', t: 'date' }, { k: 'time', l: 'Час', t: 'time' },
    { k: 'address', l: 'Адреса' }, { k: 'cuisine', l: 'Кухня' },
    { k: 'tier', l: 'Рівень цін', t: 'select', o: ['', '$', '$$', '$$$'] }, { k: 'walk', l: 'Хвилин пішки', t: 'number' },
    { k: 'cost', l: 'Орієнтовно на особу, ₴', t: 'number' },
    { k: 'status', l: 'Статус', t: 'select', o: ['Заплановано', 'Забронювали столик', 'Самі готуємо', 'Входить у проживання'] },
    { k: 'verified', l: 'Дані перевірено з актуального джерела', t: 'select', o: ['Ні', 'Так'] }, { k: 'reservation', l: 'Потрібне бронювання', t: 'select', o: ['Ні', 'Так'] },
    { k: 'covers', l: 'Які обмеження закриває заклад' }, { k: 'link', l: 'Джерело (https://…)' },
    { k: 'guests', l: 'Хто', t: 'people' }, { k: 'alt', l: 'Запасні варіанти' },
    { k: 'menu', l: 'Орієнтовне меню по учасниках', t: 'area' }, { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  defaults: s => ({ date: tripInfo(s).start, status: 'Заплановано', verified: 'Ні', reservation: 'Ні' }),
  render(s, d) {
    const tabs = [['plan', 'План по днях'], ['prefs', 'Анкети вподобань'], ['budget', 'Бюджет і добові']];
    return ui.head('Харчування', 'Де й що їсти: з урахуванням алергій, дієт і добових кожного.', 'food', '<button data-fexport>Дані для скіла</button><button data-fimport data-write>Імпорт плану</button><button data-fclaude data-write>' + (busy ? 'Складаю…' : 'Скласти з Claude') + '</button>') +
      `<div class="subtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${view === k}" data-fview="${k}">${l}</button>`).join('')}</div>` +
      (note ? `<div class="alert soft">${esc(note)}</div>` : '') +
      (view === 'prefs' ? prefsView(s) : view === 'budget' ? budgetView(s, d) : planView(s, d));
  },
  bind(main, api) {
    const s = api.state;
    main.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      const ds = t.dataset;
      if (ds.fview) { view = ds.fview; note = ''; return api.refresh(); }
      if (ds.fpref) {
        const p = s.people.find(x => x.id === ds.fpref); if (!p) return;
        return openForm({ title: 'Анкета: ' + p.name, fields: PREF_FIELDS, item: p, isNew: false, onSave: v => api.save('people', { ...p, ...v }) });
      }
      if ('fset' in ds) return openForm({ title: 'Налаштування харчування', fields: SET_FIELDS, item: { currency: 'UAH', ...s.dining }, isNew: false, onSave: v => api.saveMeta('dining', { ...s.dining, ...v }) });
      if ('fexport' in ds) {
        try { await navigator.clipboard.writeText(JSON.stringify(skillInput(s), null, 2)); note = 'Дані скопійовано. Вставте їх у Claude Code зі скілом trip-dining — він знайде реальні заклади біля житла й поверне JSON для кнопки «Імпорт плану».'; }
        catch { note = 'Не вдалося скопіювати: браузер заборонив доступ до буфера.'; }
        return api.refresh();
      }
      if ('fimport' in ds) return openForm({
        title: 'Імпорт плану харчування', isNew: true, item: {},
        fields: [{ k: 'json', l: 'Вставте JSON, який повернув скіл trip-dining (формат output-schema.json)', t: 'area' }],
        onSave: async v => {
          let data; try { data = JSON.parse(v.json); } catch { note = 'Не вдалося прочитати JSON — перевірте формат.'; return api.refresh(); }
          const n = await importPlan(data, api); view = 'plan'; note = n ? `Імпортовано прийомів їжі: ${n}.` : 'У JSON не знайдено жодного прийому їжі (поле days[].meals).'; api.refresh();
        }
      });
      if ('fclaude' in ds && !busy) {
        let sample = null;
        try { sample = window.claude ? await window.claude.use('sample') : null; } catch { }
        if (!sample) { note = 'Claude доступний, коли сторінку відкрито в Claude. Інакше скористайтеся «Дані для скіла» → Claude Code → «Імпорт плану».'; return api.refresh(); }
        busy = true; note = 'Складаю план харчування…'; api.refresh();
        const input = skillInput(s);
        const prompt = `Ти — скіл trip-dining: плануєш харчування команди у відрядженні.
Дані поїздки та анкети учасників (JSON): ${JSON.stringify(input)}
Правила: жорсткі обмеження (алергії, дієти) мають пріоритет над усім; для групових прийомів їжі — заклади, де кожен має щонайменше 2 придатні страви; сніданок біля житла, обід ≤ 10 хв від офісу, вечеря атмосферніша; алкоголь не включай у бюджет.
У тебе немає доступу до пошуку, тому НЕ вигадуй назви, адреси, ціни чи години роботи: у venue.name пиши ТИП закладу (наприклад, «Бістро з бізнес-ланчем біля готелю»), venue.verified = false, ціни — орієнтовним діапазоном у гривнях.
Дай план на кожен день поїздки: сніданок (якщо не включено в готель), обід, вечеря; 2 варіанти на слот; меню для кожного учасника з алергенами.
Поверни лише JSON за схемою: {"days":[{"date":"YYYY-MM-DD","meals":[{"slot":"breakfast|lunch|dinner|business_dinner|snack","time":"HH:MM","participant_ids":["..."],"options":[{"rank":1,"venue":{"name":"...","cuisine":"...","price_tier":"$|$$|$$$","walk_minutes":5,"covers_restrictions":["..."],"reservation_required":false,"verified":false},"menu":[{"participant_id":"...","items":[{"dish":"...","allergens":["..."],"price_min":200,"price_max":300}],"note":""}]}]}]}],"tips":["..."],"warnings":["..."]}`;
        try { const n = await importPlan(await sample.json(prompt), api); view = 'plan'; note = `Claude склав план: ${n} прийомів їжі. Назви — це типи закладів, не перевірені; для реальних закладів скористайтеся скілом trip-dining у Claude Code.`; }
        catch (err) { note = err?.code === 'rate_limited' ? 'Забагато запитів. Спробуйте за хвилину.' : 'Не вдалося скласти план. Спробуйте ще раз.'; }
        finally { busy = false; api.refresh(); }
      }
    });
  }
};
