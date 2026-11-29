// ШАБЛОН РОЗДІЛУ. Скопіюйте цей файл, перейменуйте й зареєструйте в sections/index.js.
// Якщо розділ зберігає власні записи — додайте назву колекції в COLLECTIONS у js/store.js.
import { esc, ui } from '../util.js';

export default {
  id: 'example',            // назва у адресі (#example): латиниця, цифри, дефіс
  icon: 'M4 4h16v16H4z',    // іконка в меню: атрибут d для SVG 24×24 (лінії)
  title: 'Приклад',         // текст вкладки
  coll: 'example',          // колекція в базі; кожен запис — окремий документ
  item: 'запис',            // як назвати один запис у заголовку форми
  fields: [                 // поля форми (типи — див. js/form.js)
    { k: 'title', l: 'Назва', req: 1 },
    { k: 'date', l: 'Дата', t: 'date' },
    { k: 'guests', l: 'Хто', t: 'people' },
    { k: 'note', l: 'Нотатка', t: 'area' }
  ],
  // s — увесь стан (s.people, s.tickets, …), d — похідні дані й хелпери (js/derive.js).
  render(s, d) {
    const list = s[this.coll];
    return ui.head(this.title, 'Короткий опис розділу.', this.coll) +
      (list.length
        ? ui.days(list, items => items.map(x => `<article class="card"><header><h3>${esc(x.title)}</h3>${ui.editBtn(this.coll, x.id)}</header><div>${d.chips(x.guests)}</div></article>`).join(''))
        : ui.empty('Записів поки немає.'));
  }
  // Необов'язково:
  // onSaved(item, api) {}      — після збереження запису
  // onDelete(id, api) {}       — перед видаленням (прибрати посилання на запис)
  // bind(main, api) {}         — власні обробники подій (викликається один раз)
};
