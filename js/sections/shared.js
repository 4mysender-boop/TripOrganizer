// Блоки, спільні для кількох розділів.
export const missing = (s, d, k, txt, ok) => {
  if (!s.people.length) return '';
  const m = s.people.filter(p => !d.has[k](p.id));
  return m.length ? `<div class="alert"><b>${txt}:</b>${d.chips(m.map(p => p.id))}</div>` : `<div class="alert okay"><b>${ok}</b></div>`;
};
