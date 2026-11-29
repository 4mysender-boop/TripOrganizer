// Точка входу: меню, верхня панель, перемикання розділів, загальні кнопки.
import { $, esc, short } from './util.js';
import { state, info, init, onChange, save, remove, saveTrip, saveMeta } from './store.js';
import { derive } from './derive.js';
import { openForm } from './form.js';
import { SECTIONS } from './sections/index.js';
import { timeline } from './sections/overview.js';

const api = { state, save, remove, saveMeta, d: () => derive(state), refresh: () => render() };
const TRIP_FIELDS = [
  { k: 'name', l: 'Назва', req: 1 }, { k: 'dest', l: 'Маршрут (для довідки)' },
  { k: 'city', l: 'Основне місто — для програми, готелів і харчування' }, { k: 'region', l: 'Область / регіон' },
  { k: 'country', l: 'Країна' }, { k: 'start', l: 'Початок', t: 'date' }, { k: 'end', l: 'Кінець', t: 'date' },
  { k: 'note', l: 'Нотатка для всіх', t: 'area' }
];
const byColl = c => SECTIONS.find(s => s.coll === c);
let tab = location.hash.slice(1);
if (!SECTIONS.some(s => s.id === tab)) tab = SECTIONS[0].id;

function statusText() {
  if (info.error) return info.error;
  if (info.mode === 'loading') return 'Завантажую дані…';
  if (info.mode === 'slow') return 'Дані поки недоступні — перевірте з’єднання';
  if (info.mode === 'error') return 'Немає доступу до спільних даних';
  if (info.mode === 'local') return 'Локальний режим: дані лише в цьому браузері';
  return info.canWrite ? 'Синхронізовано з командою' : 'Лише перегляд';
}
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// Поки користувач тисне кнопку, не перемальовуємо: інакше збереження поля (подія change при втраті фокусу)
// замінить кнопку під курсором і клік загубиться. Відкладене перемальовування виконуємо одразу після кліку.
let holding = false, pending = false;
addEventListener('pointerdown', () => { holding = true; }, true);
const release = () => setTimeout(() => { holding = false; if (pending) { pending = false; render(); } }, 0);
addEventListener('pointerup', release, true); addEventListener('pointercancel', release, true);

function render() {
  if (holding) { pending = true; return; }
  const d = derive(state), t = state.trip;
  $('#tname').textContent = t.name || 'Нова поїздка';
  $('#tdest').textContent = [t.dest || t.city, t.start && short(t.start) + (t.end ? ' – ' + short(t.end) : ''), state.people.length + ' учасн.'].filter(Boolean).join(' · ');
  $('#status').textContent = statusText();
  $('#status').dataset.mode = info.mode;
  $('#editTrip').hidden = !info.canWrite;
  const count = s => s.count ? s.count(state) : (state[s.coll] || []).length;
  const links = SECTIONS.map(s => { const n = count(s); return `<a href="#${s.id}"${s.id === tab ? ' aria-current="page"' : ''}>${icon(s.icon || '')}<span>${s.title}</span>${n !== '' ? `<em>${n}</em>` : ''}</a>`; }).join('');
  $('#nav').innerHTML = links;
  $('#bnav').innerHTML = links;
  const sec = SECTIONS.find(s => s.id === tab), main = $('#main');
  // зберігаємо фокус і курсор, бо розділ перемальовується, коли приходять зміни від команди
  const a = document.activeElement, fid = a && main.contains(a) && a.id, sel = fid && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  try { main.innerHTML = sec.render(state, d); }
  catch (e) { console.error(e); main.innerHTML = `<div class="alert">Розділ «${esc(sec.title)}» не вдалося показати: ${esc(e.message)}</div>`; }
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); if (sel) try { el.setSelectionRange(...sel); } catch { } } }
  if (!info.canWrite) main.querySelectorAll('[data-add],[data-edit],[data-auto],[data-move],[data-write],[data-kb],[data-hs]').forEach(b => b.disabled = true);
  for (const tb of main.querySelectorAll('table.stack')) {
    const heads = [...tb.rows[0].cells].map(c => c.textContent);
    tb.querySelectorAll('tbody td,tfoot td').forEach(c => c.dataset.l = heads[c.cellIndex] || '');
  }
}

function edit(coll, id) {
  const sec = byColl(coll); if (!sec || !sec.fields?.length) return;
  const found = state[coll].find(x => x.id === id), isNew = !found;
  // новий запис одразу отримує місто й дати поїздки (розділ задає їх у defaults)
  const item = found || { ...(sec.defaults?.(state) || {}) };
  openForm({
    title: (isNew ? 'Новий запис: ' : 'Змінити: ') + sec.item, fields: sec.fields, item, isNew,
    onSave: async v => {
      const rec = { ...item, ...v, id: found?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7) };
      if (await save(coll, rec)) await sec.onSaved?.(rec, api);
    },
    onDelete: isNew ? null : async () => { await sec.onDelete?.(id, api); await remove(coll, id); }
  });
}

const main = $('#main');
main.addEventListener('click', e => {
  const a = e.target.closest('[data-add]'), ed = e.target.closest('[data-edit]');
  if (a && a.dataset.add) edit(a.dataset.add);
  else if (ed) { const [c, i] = ed.dataset.edit.split(':'); edit(c, i); }
});
SECTIONS.forEach(s => s.bind?.(main, api));

$('#editTrip').onclick = () => openForm({ title: 'Поїздка', fields: TRIP_FIELDS, item: state.trip, isNew: false, onSave: v => {
  const t = state.trip || {};
  // змінили місто, а область лишили — стара область уже не підходить, її підставить каталог
  if ((v.city || '') !== (t.city || '') && (v.region || '') === (t.region || '')) v.region = '';
  return saveTrip({ ...t, ...v });
} });

$('#copyPlan').onclick = async () => {
  const d = derive(state), t = state.trip, L = [`${t.name || 'Поїздка'}${t.dest ? ' — ' + t.dest : ''}`];
  if (t.start) L.push(`${short(t.start)} – ${short(t.end)}`);
  if (t.note) L.push(t.note);
  let day = null;
  for (const e of timeline(state, d)) {
    if (e.date !== day) { day = e.date; L.push('', (e.date ? short(e.date) : 'Без дати').toUpperCase()); }
    L.push(`• ${e.time || '—'}  ${e.kind}: ${e.title}${e.sub ? ' (' + e.sub + ')' : ''}`);
  }
  if (state.cars.length) L.push('', 'АВТО', ...state.cars.map(c => `• ${c.name}: ${d.occ(c.id).map(d.pname).join(', ') || 'порожньо'}`));
  const b = $('#copyPlan');
  try { await navigator.clipboard.writeText(L.join('\n')); b.textContent = 'Скопійовано'; } catch { b.textContent = 'Не вдалося скопіювати'; }
  setTimeout(() => b.textContent = 'Скопіювати план', 2000);
};

addEventListener('hashchange', () => { const h = location.hash.slice(1); if (SECTIONS.some(s => s.id === h)) { tab = h; render(); scrollTo(0, 0); } });
onChange(render);
render();
init();
