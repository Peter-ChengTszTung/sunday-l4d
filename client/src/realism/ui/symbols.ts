// Drawn on a 24-unit grid. Only immutable paths live here. Player names
// and server messages always go into text nodes.
const figures = {
  left: 'M16 4L8 12 16 20',
  right: 'M8 4L16 12 8 20',
  next: 'M3 12H21M14 5L21 12 14 19',
  down: 'M5 9L12 16 19 9',
  up: 'M5 15L12 8 19 15',
  close: 'M5 5L19 19M5 19L19 5',
  user: 'M8 7A4 4 0 1 0 16 7 4 4 0 1 0 8 7ZM4 21V19C4 12 20 12 20 19V21Z',
  map: 'M2.5 5L9 2.5 15 5 21.5 2.5V19L15 21.5 9 19 2.5 21.5ZM9 2.5V19M15 5V21.5',
  pin: 'M19 9Q19 14 12 22Q5 14 5 9A7 7 0 1 1 19 9ZM9.5 9A2.5 2.5 0 1 0 14.5 9 2.5 2.5 0 1 0 9.5 9Z',
  difficulty: 'M3 19L3 15H6V19ZM10 19V10H13V19ZM17 19V5H20V19Z',
  lock: 'M4.5 10H19.5V21H4.5ZM7.5 10V7A4.5 4.5 0 1 1 16.5 7V10M12 14V17',
  quick: 'M14 2L4 14H11L10 22 20 10H13Z',
  squad:
    'M6 8A3.2 3.2 0 1 0 12.4 8 3.2 3.2 0 1 0 6 8ZM2 20V18.7C2 12.5 16 12.5 16 18.7V20ZM16 5A3.1 3.1 0 1 1 16 11.2M17 14Q22 14.6 22 19.7H20',
  cross:
    'M4 12A8 8 0 1 0 20 12 8 8 0 1 0 4 12ZM12 2V7M12 17V22M2 12H7M17 12H22M11.3 12A.7 .7 0 1 0 12.7 12 .7 .7 0 1 0 11.3 12',
  lab: 'M8 3H16M9 3V10L3 20V21H21V20L15 10V3M7 14H17',
  language:
    'M2.5 12A9.5 9.5 0 1 0 21.5 12 9.5 9.5 0 1 0 2.5 12ZM12 2.5C6.8 6.7 6.8 17.3 12 21.5C17.2 17.3 17.2 6.7 12 2.5ZM3 12H21',
  settings:
    'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H7M11 18H21M7 4H11V8H7ZM14 10H18V14H14ZM7 16H11V20H7Z',
  keys: 'M2 5H22V19H2ZM6 9H6.2M10 9H10.2M14 9H14.2M18 9H18.2M6 12H6.2M10 12H10.2M14 12H14.2M18 12H18.2M8 15H16',
  screen: 'M3 4H21V16H3ZM12 16V20M8 20H16',
  speaker: 'M3 9H7L13 4V20L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  mute: 'M3 9H7L13 4V20L7 15H3ZM17 9L22 15M17 15L22 9',
  check: 'M4 12L9 17L20 6',
  access: 'M10 4A2 2 0 1 0 14 4 2 2 0 1 0 10 4ZM3 8L12 9L21 8M12 9V14M7 22L12 14L17 22',
  quit: 'M12 4H4V20H12M10 12H21L17 8M21 12L17 16',
  link: 'M9 15L15 9M13 6L15 4A3.6 3.6 0 0 1 20 9L16 13Q14 15 12 14M11 18L9 20A3.6 3.6 0 0 1 4 15L8 11Q10 9 12 10',
  retry: 'M5 7A9 9 0 1 1 3.1 13M5 2V7H10',
  play: 'M6 3L20 12L6 21Z',
  goal: 'M12 3L21 12L12 21L3 12ZM12 9L15 12L12 15L9 12Z',
  compass: 'M3 12A9 9 0 1 1 21 12 9 9 0 1 1 3 12ZM7 17L10 10L17 7L14 14Z',
  stop: 'M4 4H20V20H4Z',
  timer: 'M10 2H14M12 2V5M18 7L20 5M4 13A8 8 0 1 1 20 13 8 8 0 1 1 4 13ZM12 8V13L15 15',
  wheel:
    'M3 11A9 9 0 1 1 21 11 9 9 0 1 1 3 11ZM12 2V11M3 11H21M6 22L12 11L18 22M6 5L18 17M6 17L18 5',
  radio: 'M4 9C2 10 2 14 4 16M20 9C22 10 22 14 20 16M7 7V18M10 4V21M14 7V18M17 9V16',
  gate: 'M6 18V6H18V18M4 5H20M9 8H15M9 11H15M2 18H22',
  coupling: 'M8 9H16V20H8ZM6 6H18V9H6ZM7 20H17V22H7ZM9 6V4Q9 1 12 1Q15 1 15 4V6M8 13H16M8 16H16',
  drum: 'M6 3H18V21H6ZM4 3H20M4 9H20M4 15H20M4 21H20',
  escort:
    'M2 6H14V17H2ZM14 9H18L22 13V17H14M5 18A2 2 0 1 0 9 18 2 2 0 1 0 5 18ZM16 18A2 2 0 1 0 20 18 2 2 0 1 0 16 18Z',
  lightbulb: 'M9 16V14A6 6 0 1 1 15 14V16ZM9 19H15M11 22H13',
  page: 'M5 2H15L20 7V22H5ZM15 2V7H20M9 11H16M9 15H16M9 19H13',
  torch: 'M7 2H17V8L15 11V22H9V11L7 8ZM7 6H17M9 11H15M12 14V16',
  route: 'M3 11L21 3L13 21L11 13Z',
  jump: 'M5 20H19M12 16V3M6 9L12 3L18 9',
  shove:
    'M6 13V5A1.5 1.5 0 0 1 9 5V10V3A1.5 1.5 0 0 1 12 3V10V4A1.5 1.5 0 0 1 15 4V10V6A1.5 1.5 0 0 1 18 6V14L17 20H9L3 13Q3 10 6 13Z',
  take: 'M3 4H7M3 4V8M17 4H21V8M17 20H21V16M3 16V20H7M8 10L12 8L16 10V14L12 16L8 14Z',
  swap: 'M3 8H20L16 4M21 16H4L8 20',
  toss: 'M3 16Q7 2 15 6Q20 8 21 14L17 12M21 14L22 10M3 17A2.2 2.2 0 1 0 7.4 17 2.2 2.2 0 1 0 3 17Z',
  drop: 'M2 15V20H22V15M12 3V15M7 10L12 15L17 10',
  pack: 'M8 5V3H16V5M6 5H18L20 9V21H4V9ZM5 13H19M10 9H14M8 16V18',
  vital: 'M2 13H7L10 6L14 18L16 13H22',
  shield: 'M12 2L20 5V12Q20 18 12 22Q4 18 4 12V5ZM12 6V18',
  rescue: 'M9 4H15V9H20V15H15V20H9V15H4V9H9Z',
  fallen: 'M11 4A2 2 0 1 0 15 4 2 2 0 1 0 11 4ZM9 7L3 14L8 16H13L16 21M11 9L13 13H18M4 21H11L8 16',
  loss: 'M12 22H8V18L4 15V10A8 8 0 0 1 20 10V15L16 18V22H12ZM7 10L10 12L7 13ZM17 10L14 12L17 13ZM12 16V14',
  warning: 'M12 3L22 20H2ZM12 9V13M12 16V16.5',
  medkit: 'M3 6H21V20H3ZM8 6V3H16V6M6 6V20M18 6V20M12 10V16M9 13H15',
  plaster:
    'M2.6 15.4L15.4 2.6Q17.8 .2 21.4 3.8Q24.1 6.6 21.4 9L9 21.4Q6.6 23.8 3.1 20.4Q.3 17.7 2.6 15.4ZM8 12L12 8L16 12L12 16ZM6 17.9L6.3 17.6M17.6 6.1L17.9 5.8',
  vitamins: 'M6 2H18V6H6ZM8 6V8L5 11V21H19V11L16 8V6M5 12H19M5 18H19M10 15H14',
  cocoa:
    'M4 9H17V17Q17 21 13 21H8Q4 21 4 17ZM17 10H20Q24 17 17 17M8 6C10 4 6 4 8 2M13 6C15 4 11 4 13 2',
  espresso: 'M6 5H18L20 9H4ZM7 9L9 21H16L17 9M6 5V2H18V5M13 12L11 15H14L12 18',
  pause: 'M6 4H9V20H6ZM15 4H18V20H15Z',
};
export type Icon = keyof typeof figures;
export function icon(id: Icon) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'mark');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', figures[id]);
  svg.append(path);
  return svg;
}

export function node<T extends keyof HTMLElementTagNameMap>(tag: T, cls = '', text = '') {
  const a = document.createElement(tag);
  if (cls) a.className = cls;
  if (text) a.textContent = text;
  return a;
}
export function button(mark: Icon, label: string, compact = false) {
  const b = node('button', compact ? 'symbol' : 'tool');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.append(icon(mark));
  if (compact) b.title = label;
  else b.append(node('span', '', label));
  return b;
}
export const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
