// Tactical readout generated from the worn objects in the scene. The
// inventory includes original names so a teammate on any preset can refer
// to the same item. Only presentation strings cross this boundary.
import { MEDS, PSTATE, WEAPONS, type WeaponId } from '../../../../shared/constants';
import { t } from '../../i18n';
import { silhouettes } from './silhouettes';
import { icon, el, node } from './symbols';

export const role: Record<WeaponId, string> = {
  pistol: t('Port sidearm'),
  magnum: t('Relay revolver'),
  deagle: t('Bay service pistol'),
  smg: t('Civic SMG'),
  shotgun: t('Rescue shotgun'),
  rifle: t('Transit rifle'),
  autoshotgun: t('Quarry automatic'),
  launcher: t('Harbor launcher'),
  stargazer: t('Stargazer'),
  bat: t('Wooden bat'),
  machete: t('Machete'),
  rattle: t('Noise lure'),
  firebomb: t('Incendiary'),
  duck: t('Decoy duck'),
  minigun: t('Rotary mount'),
  cannon: t('Rescue cannon'),
  rockets: t('Rocket pod'),
  bubble: t('Foam projector'),
  splash: t('Water cannon'),
};
const labels = new Map(WEAPONS.map((w) => [t(w.name), w.id]));
const abbrev = (name: string) => labels.get(name.split(' ×')[0]);
const tag = (text: string) => node('kbd', 'binding', text);

export function profile(id: WeaponId) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const [w, h, outline, shade] = silhouettes[id];
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('class', 'profile');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of [outline, shade]) {
    if (!d) continue;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    if (d === shade) {
      path.setAttribute('fill', '#171d1c');
      path.setAttribute('opacity', '.385');
    }
    svg.append(path);
  }
  return svg;
}

export function attachKit() {
  const hp = el('hpwrap');
  const track = node('div', 'track');
  track.append(node('i', 'loss-trace'), el('hpbar'));
  const data = node('div', 'hp-info');
  const state = node('span', 'health-symbol');
  state.append(icon('rescue'));
  const label = node('span', 'condition');
  data.append(state, el('hptext'), label);
  const plate = el('armor');
  const shell = node('div', 'track');
  shell.append(el('armorbar'));
  plate.append(icon('shield'), shell, node('b'));
  hp.append(data, track);
  el('vitals').append(plate);
  const aids = node('div', 'pouch');
  el('buzz').querySelector('i')!.replaceChildren(icon('quick'));
  aids.append(el('meds'), el('buzz'));
  const belt = node('div', 'belt');
  belt.append(el('slots'), el('throwable'));
  el('status').replaceChildren(el('team'), aids, el('vitals'));
  const readout = node('div', 'readout');
  const paper = node('div', 'stamp');
  const info = node('div', 'counter');
  info.append(el('wname'), el('acount'), el('aheat'));
  readout.append(paper, info);
  el('ammo').append(readout, belt);
  for (const id of ['hpwrap', 'armor', 'aheat']) {
    const element = el(id);
    element.setAttribute('role', 'meter');
    element.setAttribute('aria-valuemin', '0');
    element.setAttribute('aria-valuemax', '100');
    element.setAttribute(
      'aria-label',
      id === 'hpwrap' ? t('Health') : id === 'armor' ? t('Armor') : t('Heat'),
    );
  }
  el('meds').setAttribute('aria-label', t('Medical supplies'));
  el('meds').setAttribute('role', 'group');
  el('throwable').setAttribute('role', 'button');
  el('throwable').setAttribute('title', t('Next throwable'));
}

export function condition(hp: number, st: number) {
  const bar = el('hpwrap');
  const down = st === PSTATE.DOWN,
    dead = st === PSTATE.DEAD;
  bar.dataset.alert = down || dead || hp <= 30 ? 'danger' : hp <= 60 ? 'hurt' : 'stable';
  bar.style.setProperty('--health', hp + '%');
  bar.setAttribute('aria-valuenow', String(hp));
  el('hptext').textContent = dead ? '' : String(hp);
  bar.querySelector('.condition')!.textContent = dead
    ? t('OUT')
    : down
      ? t('Down')
      : hp <= 30
        ? t('Critical')
        : '';
  const symbol = down ? 'fallen' : dead ? 'loss' : 'rescue';
  const here = bar.querySelector<HTMLElement>('.health-symbol')!;
  if (here.dataset.symbol !== symbol) {
    here.dataset.symbol = symbol;
    here.replaceChildren(icon(symbol));
  }
}

export function treatments(counts: readonly number[], selection: number) {
  const tiles: HTMLElement[] = [],
    description: HTMLElement[] = [];
  for (const [k, m] of MEDS.entries()) {
    if (counts[k] < 1) continue;
    const tile = node('div', 'med');
    tile.dataset.k = String(k);
    tile.title = t(m.name);
    tile.setAttribute('role', 'button');
    tile.setAttribute('aria-label', t(m.name) + ' ×' + counts[k]);
    tile.setAttribute('aria-pressed', String(selection === k));
    tile.append(icon(m.id));
    if (counts[k] > 1) tile.append(node('b', '', String(counts[k])));
    if (k === selection) {
      tile.classList.add('sel');
      tile.append(tag('Q'));
    }
    tiles.push(tile);
    const row = node('li', selection === k ? 'equipped' : '');
    const name = node('div');
    name.append(node('b', '', t(m.name) + ' ×' + counts[k]), node('small', '', t(m.blurb)));
    row.append(icon(m.id), name);
    description.push(row);
  }
  if (tiles.length > 1) tiles.push(tag('Z'));
  const target = el('meds');
  target.hidden = tiles.length === 0;
  target.replaceChildren(...tiles);
  el('care-list')?.replaceChildren(...description);
}

export function throwable(text: string, binding: string) {
  const tile = el('throwable');
  tile.hidden = !text;
  if (!text) return;
  const id = abbrev(text);
  const name = el('throwname');
  name.replaceChildren(...(id ? [profile(id)] : []), node('b', '', text.split(' ×')[1] ?? '1'));
  tile.setAttribute('aria-label', text + ' · ' + t('Next throwable'));
  el('throwkey').textContent = binding;
}

export function armament(name: string, kind: string, reloading: boolean) {
  const id = kind && Object.hasOwn(role, kind) ? (kind as WeaponId) : abbrev(name);
  const short = id ? role[id] : name;
  const note = name.includes(' · ') ? name.slice(name.indexOf(' · ')) : '';
  el('wname').textContent = short + (reloading ? ' · ' + t('reloading…') : id ? note : '');
  const mount = el('ammo').querySelector<HTMLElement>('.stamp')!;
  if (mount.dataset.item === kind) return;
  mount.dataset.item = kind;
  mount.replaceChildren(...(id ? [profile(id)] : []));
}

export function compartments(list: string[], slot: number) {
  const mini: HTMLElement[] = [],
    detail: HTMLElement[] = [];
  list.forEach((value, i) => {
    if (!value) return;
    const id = abbrev(value);
    const tile = node('span', 'compartment');
    const active = slot === i + 1;
    tile.classList.toggle('on', active);
    tile.setAttribute('aria-label', String(i + 1) + ' ' + value);
    tile.title = value;
    tile.append(tag(String(i + 1)), id ? profile(id) : node('small', '', value));
    mini.push(tile);
    const row = node('li', active ? 'equipped' : '');
    const label = node('div');
    label.append(node('b', '', id ? role[id] : value));
    if (id && role[id] !== value) label.append(node('small', '', value));
    row.append(tag(String(i + 1)), ...(id ? [profile(id)] : []), label);
    detail.push(row);
  });
  el('slots').replaceChildren(...mini);
  el('kit-list')?.replaceChildren(...detail);
}
