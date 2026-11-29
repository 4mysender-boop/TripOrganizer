# Інтеграція пошуку закладів у застосунок

Логіка та сама, що в [scripts/find-places.ps1](scripts/find-places.ps1): два HTTP-запити до безкоштовних сервісів OpenStreetMap. Ключ не потрібен.

## Потік
1. Користувач вводить місто й адресу житла (або застосунок бере їх з бронювання).
2. **Геокодування** адреси → координати.
3. **Пошук закладів** у радіусі від координат.
4. Сортування: спершу заклади з потрібними дієтичними позначками, потім за відстанню.
5. Список закладів і анкети учасників передаються Claude зі скілом `trip-dining`. Claude складає план у JSON за [output-schema.json](output-schema.json).

## 1. Геокодування (Nominatim)
```
GET https://nominatim.openstreetmap.org/search?format=json&limit=1&q=<адреса, місто>
User-Agent: TripOrganizer/1.0
```
Відповідь: `[{ "lat": "52.22", "lon": "21.00", "display_name": "..." }]`. Координати повертаються рядками.

## 2. Заклади поруч (Overpass)
```
POST https://overpass-api.de/api/interpreter
Content-Type: application/x-www-form-urlencoded

data=[out:json][timeout:30];nwr["amenity"~"^(restaurant|cafe|fast_food)$"]["name"](around:800,52.22,21.00);out center tags;
```
Корисні теги в `elements[].tags`:

| Тег | Що це |
|-----|-------|
| `name`, `amenity`, `cuisine` | назва, тип, кухня (`italian;pizza`) |
| `addr:street`, `addr:housenumber` | адреса |
| `opening_hours` | години (формат OSM, напр. `Mo-Fr 09:00-22:00`) |
| `website` / `contact:website`, `phone` | контакти |
| `diet:vegan`, `diet:vegetarian`, `diet:gluten_free`, `diet:halal`, `diet:kosher`, `diet:lactose_free` | `yes` / `only` / `no` / `limited` |

Координати: `lat`/`lon` у вузлів, `center.lat`/`center.lon` у будівель (way/relation). Відстань рахуйте формулою гаверсинуса, пішки ≈ 80 м/хв.

Запасний сервер Overpass: `https://overpass.kumi.systems/api/interpreter`.

## Обмеження і правила
- **Nominatim:** не більше 1 запиту на секунду, обов'язковий `User-Agent` з назвою застосунку, результати кешуйте. Для продакшену з великим навантаженням краще власний екземпляр або платний геокодер.
- **Overpass:** безкоштовний сервер має ліміти. Кешуйте результати за координатами та радіусом (наприклад, на добу).
- **Атрибуція:** в інтерфейсі показуйте «© OpenStreetMap contributors».
- У даних OSM немає цін, рейтингів і фото. Якщо вони потрібні, додайте Google Places API або Foursquare (потрібен ключ). Схема відповіді вже має поля `rating` і `source`.
- Не передавайте в ці сервіси імена учасників чи інші персональні дані — лише адресу житла.
