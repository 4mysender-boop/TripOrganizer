// Точка входу: шапка, вкладки, перемикання розділів, загальні кнопки.
import { $, esc, money, short, byDT, uid } from './util.js';
import { state, info, init, onChange, save, remove, saveTrip } from './store.js';
import { derive } from './derive.js';
import { openForm } from './form.js';
import { SECTIONS } from './sections/index.js';

const api = { state, save, remove, d: () => derive(state) };
const TRIP_FIELDS = [
  { k: 'name', l: 'Назва', req: 1 }, { k: 'dest', l: 'Маршрут' },
  { k: 'start', l: 'Початок', t: 'date' }, { k: 'end', l: 'Кінець', t: 'date' },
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
  if (info.mode === 'local') return 'Локальний режим: дані зберігаються лише в цьому браузері';
  return info.canWrite ? 'Зміни бачить уся команда в реальному часі' : 'У вас доступ лише на перегляд';
}

function header(d) {
  const t = state.trip, n = state.people.length;
  $('#tname').textContent = t.name || 'Нова поїздка';
  $('#tdest').textContent = [t.dest, t.start && short(t.start) + (t.end ? ' – ' + short(t.end) : '')].filter(Boolean).join(' · ') || 'Вкажіть маршрут і дати';
  const meter = (label, k) => {
    const v = state.people.filter(p => d.has[k](p.id)).length, pc = n ? Math.round(v / n * 100) : 0;
    return `<div class="meter"><span>${label}</span><span class="bar"><i class="${pc < 100 ? 'low' : ''}" style="width:${pc}%"></i></span><b>${v} з ${n}</b></div>`;
  };
  const line = (label, txt) => `<div class="meter"><span>${label}</span><span class="muted">${txt}</span><b></b></div>`;
  const total = Object.values(d.costs()).reduce((a, x) => a + x.sum, 0);
  $('#ready').innerHTML = `<h3>Готовність</h3>${meter('Квитки', 't')}${meter('Місце в авто', 'c')}${meter('Поселення', 'h')}${line('Харчування', state.food.length + ' прийомів їжі')}${line('Програма', state.program.length + ' подій')}<div class="budget"><span>Бюджет на особу, у середньому</span><strong>${money(n ? total / n : 0)}</strong></div>`;
  $('#status').textContent = statusText();
  $('#editTrip').hidden = !info.canWrite;
}

function render() {
  const d = derive(state);
  header(d);
  $('#tabs').innerHTML = SECTIONS.map(s => `<a href="#${s.id}"${s.id === tab ? ' aria-current="page"' : ''}>${s.title}<span>${(state[s.coll] || []).length}</span></a>`).join('');
  const sec = SECTIONS.find(s => s.id === tab);
  const main = $('#main');
  try { main.innerHTML = sec.render(state, d); }
  catch (e) { console.error(e); main.innerHTML = `<div class="alert">Розділ «${esc(sec.title)}» не вдалося показати: ${esc(e.message)}</div>`; }
  if (!info.canWrite) main.querySelectorAll('[data-add],[data-edit],[data-auto],[data-move]').forEach(b => b.disabled = true);
  for (const t of main.querySelectorAll('table.stack')) {
    const heads = [...t.rows[0].cells].map(c => c.textContent);
    t.querySelectorAll('tbody td,tfoot td').forEach(c => c.dataset.l = heads[c.cellIndex] || '');
  }
}

function edit(coll, id) {
  const sec = byColl(coll); if (!sec) return;
  const item = state[coll].find(x => x.id === id) || {};
  const isNew = !item.id;
  openForm({
    title: (isNew ? 'Новий ' : 'Змінити: ') + sec.item, fields: sec.fields, item, isNew,
    onSave: async v => {
      const rec = { ...item, ...v, id: item.id || uid() };
      if (await save(coll, rec)) await sec.onSaved?.(rec, api);
    },
    onDelete: isNew ? null : async () => { await sec.onDelete?.(id, api); await remove(coll, id); }
  });
}

const main = $('#main');
main.addEventListener('click', e => {
  const a = e.target.closest('[data-add]'), ed = e.target.closest('[data-edit]');
  if (a) edit(a.dataset.add);
  else if (ed) { const [c, i] = ed.dataset.edit.split(':'); edit(c, i); }
});
SECTIONS.forEach(s => s.bind?.(main, api));

$('#editTrip').onclick = () => openForm({ title: 'Поїздка', fields: TRIP_FIELDS, item: state.trip, isNew: false, onSave: v => saveTrip({ ...state.trip, ...v }) });

$('#copyPlan').onclick = async () => {
  const d = derive(state), t = state.trip, L = [`${t.name || 'Поїздка'}${t.dest ? ' — ' + t.dest : ''}`];
  if (t.start) L.push(`${short(t.start)} – ${short(t.end)}`);
  if (t.note) L.push(t.note);
  const block = (h, rows) => rows.length && L.push('', h, ...rows);
  const sorted = c => [...state[c]].sort(byDT);
  block('КВИТКИ', sorted('tickets').map(x => `• ${short(x.date)} ${x.time || ''} ${x.from} → ${x.to} (${x.kind} ${x.number}) — ${x.status}: ${(x.pax || []).map(d.pname).join(', ')}`));
  block('АВТО', state.cars.map(c => `• ${c.name}: ${d.occ(c.id).map(d.pname).join(', ') || 'порожньо'}`));
  block('ЖИТЛО', state.hotels.map(h => `• ${h.name}, ${h.city}: ${short(h.checkin)} – ${short(h.checkout)} — ${h.status}`));
  block('ХАРЧУВАННЯ', sorted('food').map(m => `• ${short(m.date)} ${m.time || ''} ${m.meal} — ${m.place}`));
  block('ПРОГРАМА', sorted('program').map(e => `• ${short(e.date)} ${e.time || ''} ${e.title}${e.place ? ' (' + e.place + ')' : ''}`));
  const b = $('#copyPlan');
  try { await navigator.clipboard.writeText(L.join('\n')); b.textContent = 'Скопійовано'; } catch { b.textContent = 'Не вдалося скопіювати'; }
  setTimeout(() => b.textContent = 'Скопіювати план', 2000);
};

addEventListener('hashchange', () => { const h = location.hash.slice(1); if (SECTIONS.some(s => s.id === h)) { tab = h; render(); } });
onChange(render);
render();
init();
