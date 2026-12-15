// The lobby card: name, language and difficulty, joining (quick play, create, invite, the open-room
// list) and the chapter and start-at pickers that also steer the lobby backdrop.
import { readLocal } from './preferences';
import { CHAPTERS, getLevel } from '../../shared/chapters';
import { DIFFICULTIES, difficultyLabel, parseDifficulty } from '../../shared/constants';
import type { Level } from '../../shared/level';
import type { RoomInfo } from '../../shared/protocol';
import type { Net, JoinOpts } from './net';
import { t, tMsg, lang, LANGS, setLang, type Lang } from './i18n';

type Draft = {
  chapter: string;
  startat: string;
  difficulty: string;
  name: string;
  priv: boolean;
  settings: boolean;
};
const once = 'chibi.quality.return';
/** A graphics switch rebuilds the form in memory. Never persist the typed
 * name or replay the submit event. Read legacy drafts once on migration. */
export function lobbyDraft(): Draft {
  const value = (id: string) => $<HTMLInputElement>(id).value;
  return {
    chapter: value('chapter'),
    startat: value('startat'),
    difficulty: value('difficulty'),
    name: value('name'),
    priv: $<HTMLInputElement>('priv').checked,
    settings: true,
  };
}
function restore(): Draft | undefined {
  try {
    const saved = sessionStorage.getItem(once);
    if (!saved) return;
    sessionStorage.removeItem(once);
    const d: Draft = JSON.parse(saved);
    if (CHAPTERS.some((c) => String(c.index) === d.chapter)) return d;
  } catch {
    /* private mode or stale data */
  }
}
export const draft = restore();

export interface LobbyDeps {
  net: Net;
  sfx: { unlock(): void };
  /** URL query parameters (`name`, `room`). */
  params: URLSearchParams;
  /** The chapter shown (and offered for a new room). */
  chapter: () => number;
  /** The level shown, for its checkpoint safe rooms. */
  level: () => Level;
  /** Show chapter `ch` behind the lobby. */
  loadChapter: (ch: number) => void;
  /** In a room or on the range (the room list stops polling). */
  inGame: () => boolean;
}

export interface Lobby {
  /** Connect with the name typed in; the lobby buttons stay disabled until it fails. */
  join(opts: Omit<JoinOpts, 'name'>): Promise<void>;
  /** Refresh the open-room list (only while the lobby is showing). */
  refreshRooms(): Promise<void>;
  /** Enable (or disable) every lobby button. */
  setButtons(enabled: boolean): void;
  /** The line under the lobby buttons (errors, disconnects). */
  message(text: string): void;
  /** The chapter picked in the chapter picker. */
  pickedChapter(): number;
  /** The start-at pick: -1 for the chapter start, else a checkpoint step index. */
  startAt(): number;
  /** Room code from an invite link (`?room=` or `#CODE`), or ''. */
  readonly inviteCode: string;
  dispose(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** How many maps chapter `i`'s chapter is made of (1 for chapters 1-4, 2 for chapter 5's two parts). */
export const chapterParts = (i: number): number => {
  const c = CHAPTERS[i];
  return c ? CHAPTERS.filter((o) => o.campaign === c.campaign && o.no === c.no).length : 1;
};
/** "part 1 of 2" for a map that is one part of a longer chapter, else ''. */
export const partLabel = (i: number): string => {
  const c = CHAPTERS[i];
  return c?.part ? t('part {p} of {of}', { p: c.part, of: chapterParts(i) }) : '';
};
/** A map's name as players read it: "Dead Quiet", or "Snooze Button, part 1 of 2". */
export const chapterName = (i: number): string => {
  const c = CHAPTERS[i],
    part = partLabel(i);
  return !c ? '' : part ? t('{title}, {part}', { title: t(c.title), part }) : t(c.title);
};
/** A campaign's heading in the chapter picker: "Campaign 2 · Chapter 5", "Campaign 1 · Chapters 1–4". */
function campaignLabel(campaign: number): string {
  const nos = CHAPTERS.filter((c) => c.campaign === campaign).map((c) => c.no),
    a = Math.min(...nos),
    b = Math.max(...nos);
  return a === b
    ? t('Campaign {c} · Chapter {a}', { c: campaign, a })
    : t('Campaign {c} · Chapters {a}–{b}', { c: campaign, a, b });
}

export function initLobby(deps: LobbyDeps, draft?: Draft): Lobby {
  const polling = new AbortController();
  const { net, sfx, params } = deps;
  const nameInput = $<HTMLInputElement>('name');
  const langSelect = $<HTMLSelectElement>('lang');
  langSelect.replaceChildren(
    ...LANGS.map((l) => {
      const o = document.createElement('option');
      o.value = l.id;
      o.textContent = l.label;
      return o;
    }),
  );
  langSelect.value = lang;
  langSelect.addEventListener('change', () => {
    setLang(langSelect.value as Lang);
  });
  /** New-room difficulty (remembered like the chapter). */
  const diffSelect = $<HTMLSelectElement>('difficulty');
  diffSelect.replaceChildren(
    ...DIFFICULTIES.map((d) => {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = t('{a}: {b}', { a: t(d.label), b: t(d.hint) });
      return o;
    }),
  );
  diffSelect.value = parseDifficulty(draft?.difficulty ?? readLocal('chibi.diff') ?? 'normal');
  nameInput.value = draft?.name ?? params.get('name') ?? readLocal('chibi.name') ?? '';
  const inviteCode = (params.get('room') ?? location.hash.slice(1))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const lobbyButtons = () => [...document.querySelectorAll<HTMLButtonElement>('#lobby button')];
  const setButtons = (enabled: boolean): void => {
    for (const b of lobbyButtons()) b.disabled = !enabled;
  };
  const message = (text: string): void => {
    $('lobbymsg').textContent = text;
  };
  async function join(opts: Omit<JoinOpts, 'name'>): Promise<void> {
    setButtons(false);
    message('');
    sfx.unlock();
    try {
      localStorage.setItem('chibi.name', nameInput.value.trim());
      localStorage.setItem('chibi.ch', String(deps.chapter()));
      localStorage.setItem('chibi.diff', diffSelect.value);
    } catch {
      /* private mode */
    }
    try {
      await net.connect({ name: nameInput.value.trim(), ...opts });
    } catch (e) {
      message(tMsg((e as Error).message));
      setButtons(true);
    }
  }
  $('create').addEventListener('submit', (e) => {
    e.preventDefault();
    void join({
      room: '',
      create: true,
      ch: deps.chapter(),
      cp: Number(startSelect.value),
      priv: $<HTMLInputElement>('priv').checked,
      diff: diffSelect.value,
    });
  });
  $('quick').addEventListener('click', () => {
    void join({ room: '' });
  });
  if (inviteCode) {
    $('invite').hidden = false;
    $('invitecode').textContent = inviteCode;
    $('joininvite').addEventListener('click', () => {
      void join({ room: inviteCode });
    });
  }

  /** Open rooms, polled while the lobby is showing. */
  async function refreshRooms(): Promise<void> {
    if (deps.inGame() || $('lobby').hidden) return;
    let list: RoomInfo[];
    try {
      list = await (
        await fetch('/api/rooms', { cache: 'no-store', signal: polling.signal })
      ).json();
    } catch {
      return;
    }
    if (polling.signal.aborted || deps.inGame()) return;
    const ul = $('rooms');
    $('roomcount').textContent = list.length ? `(${list.length})` : '';
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = t('No open rooms yet. Create one!');
      ul.replaceChildren(li);
      return;
    }
    ul.replaceChildren(
      ...list.map((r) => {
        const li = document.createElement('li');
        const rt = document.createElement('div');
        rt.className = 'rt';
        const code = document.createElement('b');
        code.textContent = r.code;
        const cMeta = CHAPTERS[r.ch];
        const chLabel = chapterName(r.ch) || t(r.title);
        rt.append(
          code,
          t('Ch {n} · {title}', {
            n: cMeta?.no ?? r.ch + 1,
            title: cMeta?.part ? `${chLabel} — ${t(cMeta.subtitle)}` : chLabel,
          }),
        );
        const diff = parseDifficulty(r.diff ?? 'normal');
        if (diff !== 'normal') {
          const d = document.createElement('span');
          d.className = `rd ${diff}`;
          d.textContent = t(difficultyLabel(diff));
          rt.append(d);
        }
        const st = document.createElement('div');
        st.className = 'rs';
        st.textContent = `${r.state === 'play' ? t('Step {n}/{of}: {obj}', { n: r.step, of: r.steps, obj: t(r.objective) }) : t(r.state === 'won' ? 'Chapter complete' : 'Regrouping')} · ${r.players.length}/${r.max} ${r.players.join(', ')}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.textContent = t(r.players.length >= r.max ? 'FULL' : 'JOIN');
        btn.disabled = r.players.length >= r.max;
        btn.addEventListener('click', () => {
          void join({ room: r.code });
        });
        li.append(rt, btn, st);
        return li;
      }),
    );
  }
  const poll = setInterval(() => {
    void refreshRooms();
  }, 3000);
  void refreshRooms();

  // Chapter picker (also swaps the lobby backdrop).
  const chapterSelect = $<HTMLSelectElement>('chapter');
  // One group per campaign; a two-map chapter lists each part ("5. Snooze Button, part 1 of 2"), chapters 1-4 as ever ("3. Title").
  chapterSelect.replaceChildren(
    ...[...new Set(CHAPTERS.map((c) => c.campaign))].map((campaign) => {
      const g = document.createElement('optgroup');
      g.label = campaignLabel(campaign);
      g.append(
        ...CHAPTERS.filter((c) => c.campaign === campaign).map((c) => {
          const o = document.createElement('option');
          o.value = String(c.index);
          o.textContent = c.part
            ? `${c.no}. ${chapterName(c.index)} — ${t(c.subtitle)}`
            : `${c.no}. ${chapterName(c.index)}`;
          return o;
        }),
      );
      return g;
    }),
  );
  chapterSelect.value = draft?.chapter ?? String(deps.chapter());
  const startSelect = $<HTMLSelectElement>('startat');
  /** "Start at" choices: the chapter start or any of its checkpoint safe rooms. */
  function fillStarts(): void {
    const opts: [number, string][] = [[-1, t('Chapter start')]];
    const level =
      Number(chapterSelect.value) === deps.chapter() && !deps.inGame()
        ? deps.level()
        : getLevel(Number(chapterSelect.value));
    level.def.steps.forEach((s, i) => {
      if (s.kind !== 'gather' || !s.checkpoint) return;
      // English drops the verb ("Regroup in the diner" → "the diner"); other languages show the whole objective.
      const where =
        lang === 'en'
          ? s.objective.replace(
              /^(Get everyone into|Get into|Get inside|Regroup in|Shelter in|Hole up in|Rest up in|Lock yourselves in)\s+/i,
              '',
            )
          : t(s.objective);
      opts.push([i, t('Safe room {n}: {where}', { n: opts.length, where })]);
    });
    startSelect.replaceChildren(
      ...opts.map(([v, label]) => {
        const o = document.createElement('option');
        o.value = String(v);
        o.textContent = label;
        return o;
      }),
    );
  }
  fillStarts();
  if (draft) {
    if ([...startSelect.options].some((o) => o.value === draft.startat))
      startSelect.value = draft.startat;
    $<HTMLInputElement>('priv').checked = draft.priv;
  }
  chapterSelect.addEventListener('change', () => {
    deps.loadChapter(Number(chapterSelect.value));
    fillStarts();
  });

  return {
    dispose() {
      polling.abort();
      clearInterval(poll);
    },
    join,
    refreshRooms,
    setButtons,
    message,
    inviteCode,
    pickedChapter: () => Number(chapterSelect.value),
    startAt: () => Number(startSelect.value),
  };
}
