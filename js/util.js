// Спільні допоміжні функції. Усе, що прийшло від користувачів, — лише через esc().
export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const num = v => +String(v ?? 0).replace(',', '.') || 0;
export const money = n => Math.round(n || 0).toLocaleString('uk-UA') + ' ₴';
export const fdate = (d, o) => {
  if (!d) return 'Без дати';
  const x = new Date(d + 'T00:00');
  return isNaN(x) ? d : x.toLocaleDateString('uk-UA', o || { weekday: 'long', day: 'numeric', month: 'long' });
};
export const short = d => fdate(d, { day: 'numeric', month: 'short' });
export const byDT = (a, b) => ((a.date || '9') + (a.time || '')).localeCompare((b.date || '9') + (b.time || ''));
export const nights = (a, b) => { const n = (new Date(b) - new Date(a)) / 864e5; return n > 0 ? Math.round(n) : 0; };
export const safeLink = u => /^https:\/\//i.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">Посилання</a>` : '';
export const badge = s => s ? `<span class="badge ${/оплачено|входить/i.test(s) ? 'ok' : /заброн/i.test(s) ? 'mid' : ''}">${esc(s)}</span>` : '';
export const STATUS = ['Заплановано', 'Заброньовано', 'Оплачено'];

// Розмітка, яку використовують кілька розділів.
export const ui = {
  head: (t, p, add, extra = '') => `<div class="shead"><div><h2>${t}</h2><p class="muted">${p}</p></div><div class="btns">${extra}${add ? `<button class="primary" data-add="${add}">+ Додати</button>` : ''}</div></div>`,
  empty: t => `<div class="empty-s">${t}</div>`,
  editBtn: (coll, id) => `<button class="ghost sm" data-edit="${coll}:${esc(id)}">Змінити</button>`,
  days(list, fn) {
    const g = {};
    [...list].sort(byDT).forEach(x => (g[x.date || ''] ??= []).push(x));
    return Object.keys(g).map(d => `<h3 class="day">${esc(fdate(d))}</h3>` + fn(g[d])).join('');
  }
};
