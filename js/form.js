// Універсальна форма. Поля описує сам розділ (масив fields), форма будується автоматично.
// Типи полів: text (за замовч.), date, time, number, tel, area, select (o: [...]), person, people, multi (o: [...], кілька варіантів), rooms (список типів номерів).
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
  if (f.t === 'multi') {
    const set = new Set(v || []);
    return `<fieldset id="${id}"><legend>${f.l}</legend>${f.o.map(o => `<label class="ck"><input type="checkbox" value="${esc(o)}"${set.has(o) ? ' checked' : ''}>${esc(o)}</label>`).join('')}</fieldset>`;
  }
  if (f.t === 'rooms') {
    const rows = (Array.isArray(v) && v.length ? v : [{}]).map(roomRow).join('');
    return `<fieldset id="${id}" class="rooms-ed"><legend>${f.l}</legend><div class="rrow rhead"><span>Тип номера</span><span>Місць</span><span>Ціна/ніч, ₴</span><span>Вільних</span><span></span></div><div data-rows>${rows}</div><button type="button" class="link" data-addrow>+ ще тип номера</button><p class="muted" style="margin:6px 0 0;font-size:13px">«Місць» — окремих спальних місць. «Вільних» залиште порожнім, якщо наявність не підтверджено: такі номери не заселяються автоматично.</p></fieldset>`;
  }
  if (f.t === 'area') return `<label class="wide">${f.l}<textarea id="${id}" rows="2">${esc(v)}</textarea></label>`;
  return `<label>${f.l}${f.req ? ' *' : ''}<input id="${id}" type="${f.t || 'text'}" value="${esc(v)}"${f.t === 'number' ? ' min="0" step="any" inputmode="decimal"' : ''}></label>`;
}

const roomRow = r => `<div class="rrow"><input aria-label="Тип номера" data-r="type" value="${esc(r.type)}" placeholder="Двомісний twin"><input aria-label="Місць" data-r="capacity" type="number" min="1" value="${esc(r.capacity)}"><input aria-label="Ціна за ніч" data-r="price" type="number" min="0" value="${esc(r.price)}"><input aria-label="Вільних номерів" data-r="available" type="number" min="0" value="${esc(r.available)}"><button type="button" class="ghost sm" data-delrow aria-label="Прибрати рядок">×</button></div>`;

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
    v[f.k] = f.t === 'people' || f.t === 'multi' ? [...el.querySelectorAll('input:checked')].map(i => i.value)
      : f.t === 'rooms' ? [...el.querySelectorAll('[data-rows] .rrow')].map(r => Object.fromEntries([...r.querySelectorAll('[data-r]')].map(i => [i.dataset.r, i.value.trim()]))).filter(r => r.type)
      : el.value.trim();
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
  if (e.target.matches('[data-addrow]')) { e.target.previousElementSibling.insertAdjacentHTML('beforeend', roomRow({})); return; }
  if (e.target.matches('[data-delrow]')) { e.target.closest('.rrow').remove(); return; }
  if (!e.target.matches('[data-all]')) return;
  const boxes = [...e.target.closest('fieldset').querySelectorAll('input')];
  const all = boxes.every(i => i.checked); boxes.forEach(i => i.checked = !all);
});
