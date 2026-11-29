// Приклад даних. Використовується лише в локальному режимі (без claude.ai) і для першого наповнення бази.
const all = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'], six = all.slice(0, 6);
export const SAMPLE = {
  trip: { name: 'Команда в Карпатах', dest: 'Київ → Львів → Яремче', start: '2026-12-12', end: '2026-12-15', note: 'Збір на вокзалі о 06:30 біля головного входу' },
  people: [
    { id: 'p1', name: 'Олена Коваль', role: 'Організаторка', phone: '+380 67 000 11 22', diet: '', car: 'c1', gender: 'Жінка', single: 'Ні', roommate: 'p3' },
    { id: 'p2', name: 'Андрій Мельник', role: 'Водій', phone: '+380 50 000 33 44', diet: '', car: 'c1', gender: 'Чоловік', single: 'Ні', roommate: '' },
    { id: 'p3', name: 'Ірина Шевчук', role: '', phone: '+380 63 000 55 66', diet: '', dietType: 'Вегетаріанське', allergies: [], cuisines: ['Місцева', 'Середземноморська'], car: 'c1', gender: 'Жінка', single: 'Ні', roommate: '' },
    { id: 'p4', name: 'Тарас Бондар', role: 'Водій', phone: '+380 97 000 77 88', diet: '', car: 'c2', gender: 'Чоловік', single: 'Ні', roommate: '' },
    { id: 'p5', name: 'Марта Лисенко', role: 'Фото', phone: '', diet: '', car: 'c2', gender: 'Жінка', single: 'Ні', roommate: '' },
    { id: 'p6', name: 'Дмитро Ткач', role: '', phone: '', diet: '', dietType: 'Їм усе', allergies: ['Горіхи'], severity: 'Не можна навіть слідів', cuisines: ['Грузинська'], car: 'c2', gender: 'Чоловік', single: 'Ні', roommate: '' },
    { id: 'p7', name: 'Софія Гнатюк', role: '', phone: '', diet: '', car: '', gender: 'Жінка', single: 'Ні', roommate: '' }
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
    { id: 'h1', name: 'Готель «Ратуша»', city: 'Львів', stars: '4', address: 'Центр, 300 м від площі Ринок', distance_km: '0.3', parking: 'Так', rating: '9.3', reviews: '980', wifi: '8.7', clean: '9.5', quiet: '8.0', work: '8.2', loc: '9.8', complaints: '', checkin: '2026-12-12', checkout: '2026-12-13', status: 'Оплачено', link: '', note: '',
      rooms: [{ type: 'Стандарт одномісний', capacity: '1', price: '2200', available: '3' }, { type: 'Двомісний twin', capacity: '2', price: '2900', available: '4' }, { type: 'Тримісний', capacity: '3', price: '3600', available: '1' }] },
    { id: 'h2', name: 'Lviv Work&Stay', city: 'Львів', stars: '3', address: 'вул. Городоцька', distance_km: '1.6', parking: 'Так', rating: '8.8', reviews: '410', wifi: '9.6', clean: '8.9', quiet: '9.1', work: '9.6', loc: '8.0', complaints: 'повільний Wi‑Fi', checkin: '2026-12-12', checkout: '2026-12-13', status: 'Варіант', link: '', note: '',
      rooms: [{ type: 'Одномісний з робочим місцем', capacity: '1', price: '1700', available: '8' }, { type: 'Twin', capacity: '2', price: '2300', available: '6' }] },
    { id: 'h3', name: 'Готель «Опера»', city: 'Львів', stars: '5', address: 'проспект Свободи', distance_km: '0.6', parking: 'Ні', rating: '9.0', reviews: '1530', wifi: '8.9', clean: '9.4', quiet: '8.8', work: '8.5', loc: '9.6', complaints: '', checkin: '2026-12-12', checkout: '2026-12-13', status: 'Варіант', link: '', note: '',
      rooms: [{ type: 'Делюкс', capacity: '2', price: '4800', available: '4' }, { type: 'Сімейний люкс', capacity: '4', price: '7900', available: '2' }] },
    { id: 'h4', name: 'Гостьовий двір «Смерека»', city: 'Яремче', stars: '3', address: 'Яремче, біля водоспаду Пробій', distance_km: '0.9', parking: 'Так', rating: '9.2', reviews: '210', wifi: '7.8', clean: '9.4', quiet: '9.6', work: '7.0', loc: '8.9', complaints: '', checkin: '2026-12-13', checkout: '2026-12-15', status: 'Заброньовано', link: '', note: 'Передоплата 30% до 1 грудня',
      rooms: [{ type: 'Котедж, спальня twin', capacity: '2', price: '2300', available: '4' }] }
  ],
  rooms: [
    { id: 'r1', hotel: 'h1', type: 'Двомісний twin', capacity: '2', price: '2900', occupants: ['p2', 'p4'] },
    { id: 'r2', hotel: 'h1', type: 'Стандарт одномісний', capacity: '1', price: '2200', occupants: ['p6'] },
    { id: 'r3', hotel: 'h1', type: 'Двомісний twin', capacity: '2', price: '2900', occupants: ['p1', 'p3'] },
    { id: 'r4', hotel: 'h1', type: 'Двомісний twin', capacity: '2', price: '2900', occupants: ['p5', 'p7'] },
    { id: 'r5', hotel: 'h4', type: 'Котедж, спальня twin', capacity: '2', price: '2300', occupants: ['p2', 'p4'] },
    { id: 'r6', hotel: 'h4', type: 'Котедж, спальня twin', capacity: '2', price: '2300', occupants: ['p6'] },
    { id: 'r7', hotel: 'h4', type: 'Котедж, спальня twin', capacity: '2', price: '2300', occupants: ['p1', 'p3'] },
    { id: 'r8', hotel: 'h4', type: 'Котедж, спальня twin', capacity: '2', price: '2300', occupants: ['p5'] }
  ],
  hsearch: { city: 'Львів', perRoom: '2', group: '7', minRating: '7.5', maxPrice: '', maxDist: '', parking: 'Так', mode: 'balance', sort: 'score' },
  food: [
    { id: 'f1', meal: 'Обід', place: "Кав'ярня біля Ринку", date: '2026-12-12', time: '13:30', cost: '450', status: 'Заплановано', guests: six, note: '' },
    { id: 'f2', meal: 'Вечеря', place: 'Ресторан галицької кухні', tier: '$$', walk: '7', verified: 'Ні', reservation: 'Так', covers: 'вегетаріанські страви, без горіхів на запит', alt: 'Кав\'ярня-бістро з широким меню', date: '2026-12-12', time: '19:30', cost: '700', status: 'Забронювали столик', guests: all, note: 'Стіл на 7, попередили про горіхи' },
    { id: 'f3', meal: 'Сніданок', place: 'У готелі', date: '2026-12-13', time: '09:00', cost: '0', status: 'Входить у проживання', guests: all, note: '' },
    { id: 'f4', meal: 'Вечеря', place: 'Котедж — готуємо самі', date: '2026-12-13', time: '20:00', cost: '350', status: 'Самі готуємо', guests: six, note: 'Закупка в Яремчі, відповідальна Марта' },
    { id: 'f5', meal: 'Обід', place: 'Колиба біля Маковиці', date: '2026-12-14', time: '13:00', cost: '550', status: 'Заплановано', guests: six, note: '' }
  ],
  dining: { perDiem: '1200', currency: 'UAH', hotelAddress: 'Львів, центр, біля площі Ринок', officeAddress: '', breakfastIncluded: 'Так', tips: ['У Львові обідня пора 13:00–15:00, бізнес-ланчі до 16:00.', 'Чайові — близько 10%, картки приймають майже скрізь.'], warnings: [] },
  culture: { country: 'Україна', region: 'Львівська обл.', city: 'Львів', start: '2026-12-12', days: '2', people: '7', budget: '1500', hours: '4', lang: 'any', cats: ['museum', 'tour', 'lecture'], sel: ['cat-9', 'cat-14', 'cat-13'], pin: {} },
  culture_acts: []
};
