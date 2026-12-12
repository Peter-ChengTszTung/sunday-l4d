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
