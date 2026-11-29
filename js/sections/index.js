// Реєстр розділів. Щоб додати новий розділ: створіть файл поруч (див. _template.js)
// і допишіть його сюди. Порядок у масиві = порядок у меню.
import overview from './overview.js';
import team from './team.js';
import tickets from './tickets.js';
import cars from './cars.js';
import hotels from './hotels.js';
import food from './food.js';
import culture from './culture.js';

export const SECTIONS = [overview, team, tickets, cars, hotels, food, culture];
