// Приклад даних. Використовується лише в локальному режимі (без claude.ai) і для першого наповнення бази.
const all = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'], six = all.slice(0, 6);
export const SAMPLE = {
  trip: { name: 'Команда в Карпатах', dest: 'Київ → Львів → Яремче', start: '2026-12-12', end: '2026-12-15', note: 'Збір на вокзалі о 06:30 біля головного входу' },
  people: [
    { id: 'p1', name: 'Олена Коваль', role: 'Організаторка', phone: '+380 67 000 11 22', diet: '', car: 'c1' },
    { id: 'p2', name: 'Андрій Мельник', role: 'Водій', phone: '+380 50 000 33 44', diet: '', car: 'c1' },
    { id: 'p3', name: 'Ірина Шевчук', role: '', phone: '+380 63 000 55 66', diet: 'Вегетаріанка', car: 'c1' },
    { id: 'p4', name: 'Тарас Бондар', role: 'Водій', phone: '+380 97 000 77 88', diet: '', car: 'c2' },
    { id: 'p5', name: 'Марта Лисенко', role: 'Фото', phone: '', diet: '', car: 'c2' },
    { id: 'p6', name: 'Дмитро Ткач', role: '', phone: '', diet: 'Алергія на горіхи', car: 'c2' },
    { id: 'p7', name: 'Софія Гнатюк', role: '', phone: '', diet: '', car: '' }
  ],
  tickets: [
    { id: 't1', kind: 'Потяг', number: 'Інтерсіті+ 743', from: 'Київ', to: 'Львів', date: '2026-12-12', time: '07:01', price: '780', status: 'Оплачено', pax: six, note: 'Вагон 4' },
    { id: 't2', kind: 'Потяг', number: 'Інтерсіті+ 744', from: 'Львів', to: 'Київ', date: '2026-12-15', time: '18:20', price: '820', status: 'Заплановано', pax: all, note: '' }
  ],
  cars: [
    { id: 'c1', name: 'Škoda Octavia (оренда)', plate: 'BC 0000 AA', driver: 'p2', seats: '5', fuel: '2400', note: '' },
    { id: 'c2', name: 'Toyota RAV4 (оренда)', plate: 'BC 1111 AA', driver: 'p4', seats: '5', fuel: '2800', note: 'Є багажник на даху' }
  ],
  hotels: [
    { id: 'h1', name: 'Готель у центрі Львова', city: 'Львів', checkin: '2026-12-12', checkout: '2026-12-13', rooms: '3 двомісні + 1 одномісний', price: '6400', status: 'Оплачено', link: '', guests: all, note: '' },
    { id: 'h2', name: 'Гостьовий двір «Смерека»', city: 'Яремче', checkin: '2026-12-13', checkout: '2026-12-15', rooms: '2 котеджі', price: '18600', status: 'Заброньовано', link: '', guests: six, note: 'Передоплата 30% до 1 грудня' }
  ],
  food: [
    { id: 'f1', meal: 'Обід', place: "Кав'ярня біля Ринку", date: '2026-12-12', time: '13:30', cost: '450', status: 'Заплановано', guests: six, note: '' },
    { id: 'f2', meal: 'Вечеря', place: 'Ресторан галицької кухні', date: '2026-12-12', time: '19:30', cost: '700', status: 'Забронювали столик', guests: all, note: 'Стіл на 7, попередили про горіхи' },
    { id: 'f3', meal: 'Сніданок', place: 'У готелі', date: '2026-12-13', time: '09:00', cost: '0', status: 'Входить у проживання', guests: all, note: '' },
    { id: 'f4', meal: 'Вечеря', place: 'Котедж — готуємо самі', date: '2026-12-13', time: '20:00', cost: '350', status: 'Самі готуємо', guests: six, note: 'Закупка в Яремчі, відповідальна Марта' },
    { id: 'f5', meal: 'Обід', place: 'Колиба біля Маковиці', date: '2026-12-14', time: '13:00', cost: '550', status: 'Заплановано', guests: six, note: '' }
  ],
  program: [
    { id: 'e1', title: 'Пішохідна екскурсія центром Львова', place: 'Площа Ринок', date: '2026-12-12', time: '15:00', price: '350', link: '', guests: all, note: '2 години, гід українською' },
    { id: 'e2', title: 'Виїзд у Яремче', place: 'Від готелю, на авто', date: '2026-12-13', time: '11:00', price: '0', link: '', guests: six, note: '≈ 3,5 год дороги' },
    { id: 'e3', title: 'Підйом на гору Маковиця', place: 'Старт від центру Яремче', date: '2026-12-14', time: '09:30', price: '0', link: '', guests: six, note: 'Взуття з протектором, термос' },
    { id: 'e4', title: 'Водоспад Пробій і сувенірний ринок', place: 'Яремче', date: '2026-12-14', time: '16:00', price: '0', link: '', guests: six, note: '' },
    { id: 'e5', title: 'Чани з травами', place: 'Гостьовий двір', date: '2026-12-15', time: '10:00', price: '600', link: '', guests: ['p1', 'p3', 'p5', 'p6'], note: 'Бронь за день' }
  ]
};
