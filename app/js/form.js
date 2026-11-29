// Універсальна форма. Поля описує сам розділ (масив fields), форма будується автоматично.
// Типи полів: text (за замовч.), date, time, number, tel, area, select (o: [...]), person, people.
import { $, esc } from './util.js';
import { state } from './store.js';

let current = null, armed = false;

function field(f, v) {
  const id = 'f_' + f.k;
  if (f.t === 'select') return `<label>${f.l}<select id="${id}">${f.o.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  if (f.t === 'person') return `<label>${f.l}<select id="${id}"><option value="">—</option>${state.people.map(p => `<option value="${esc(p.id)}"${p.id === v ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
  if (f.t === 'people') {
    const set = new Set(v || []);
    return `<fieldset id="${id}"><legend>${f.l} <button type="button" class="link" data-all>усі / ніхто</button></legend>${state.people.map(p => `<label class="ck"><input type="checkbox" value="${esc(p.id)}"${set.has(p.id) ? ' checked' : ''}>${esc(p.name)}</label>`).join('') || '<p class="muted">Спершу додайте людей у розділі «Команда».</p>'}</fieldset>`;
  }
  if (f.t === 'area') return `<label class="wide">${f.l}<textarea id="${id}" rows="2">${esc(v)}</textarea></label>`;
  return `<label>${f.l}${f.req ? ' *' : ''}<input id="${id}" type="${f.t || 'text'}" value="${esc(v)}"${f.t === 'number' ? ' min="0" step="any" inputmode="decimal"' : ''}></label>`;
}

/**
 * Відкрити форму.
 * @param {object} o { title, fields, item, isNew, onSave(values), onDelete? }
 */
export function openForm(o) {
  current = o; armed = false;
  $('#ftitle').textContent = o.title;
  $('#fbody').innerHTML = o.fields.map(f => field(f, o.item[f.k] ?? (f.t === 'people' && o.isNew ? state.people.map(p => p.id) : ''))).join('');
  const d = $('#fdel'); d.hidden = !o.onDelete; d.textContent = 'Видалити';
  $('#modal').hidden = false;
  setTimeout(() => $('#fbody input,#fbody select')?.focus(), 30);
}
const close = () => { $('#modal').hidden = true; current = null; };

$('#form').addEventListener('submit', e => {
  e.preventDefault(); if (!current) return;
  const v = {};
  for (const f of current.fields) {
    const el = document.getElementById('f_' + f.k);
    v[f.k] = f.t === 'people' ? [...el.querySelectorAll('input:checked')].map(i => i.value) : el.value.trim();
    if (f.req && !v[f.k]) { el.style.borderColor = 'var(--acc)'; el.focus(); return; }
  }
  const cb = current.onSave; close(); cb(v);
});
$('#fdel').onclick = () => {
  if (!current?.onDelete) return;
  if (!armed) { armed = true; $('#fdel').textContent = 'Точно видалити?'; return; }
  const cb = current.onDelete; close(); cb();
};
$('#fcancel').onclick = close;
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') close(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) close(); });
$('#fbody').addEventListener('click', e => {
  if (!e.target.matches('[data-all]')) return;
  const boxes = [...e.target.closest('fieldset').querySelectorAll('input')];
  const all = boxes.every(i => i.checked); boxes.forEach(i => i.checked = !all);
});
