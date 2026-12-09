// Testing Room commands (docs/testing-room.md): the one list the server (server/sandbox.ts), the in-game console,
// the `window.__test` API and the headless scenario runner (scripts/scenarios.ts) all share. A command is a name,
// positional arguments and named options; a console line `spawn charger corridor count=2 frozen` parses to
// { cmd: 'spawn', pos: ['charger', 'corridor', 'frozen'], opt: { count: 2 } }.

/** One argument value: a number, a list of numbers ("12,30" or "12,4.2,30"), true/false, or a word. */
export type ArgValue = string | number | boolean | number[];
export interface Command {
  cmd: string;
  pos: ArgValue[];
  opt: Record<string, ArgValue>;
}

/** Parse one token: numbers, "x,z" lists, true/false/on/off, else the word itself. */
export function argValue(tok: string): ArgValue {
  if (/^-?\d+(\.\d+)?$/.test(tok)) return Number(tok);
  if (/^-?\d+(\.\d+)?(,-?\d+(\.\d+)?)+$/.test(tok)) return tok.split(',').map(Number);
  if (tok === 'true' || tok === 'on') return true;
  if (tok === 'false' || tok === 'off') return false;
  return tok;
}

/** A console line ('/spawn charger corridor count=2'); the leading slash is optional. Null for an empty line. */
export function parseLine(line: string): Command | null {
  const toks = line.trim().replace(/^\//, '').split(/\s+/).filter(Boolean);
  if (!toks.length) return null;
  const out: Command = { cmd: toks[0].toLowerCase(), pos: [], opt: {} };
  for (const t of toks.slice(1)) {
    const eq = t.indexOf('=');
    if (eq > 0) out.opt[t.slice(0, eq).toLowerCase()] = argValue(t.slice(eq + 1));
    else out.pos.push(argValue(t));
  }
  return out;
}

/**
 * Every command: its usage line and what it does (English; the console translates them). WHERE is a bay id
 * (`arena`), `bay.stand` / `bay.cam`, `ahead` (in front of you, `ahead=M` metres), a survivor's name or id,
 * or metres `x,z` / `x,y,z`. WHO is `me` (default), `all`, a survivor's or bot's name, or a player id.
 */
export const COMMANDS: Record<string, { use: string; help: string }> = {
  help: { use: 'help [command]', help: 'List the commands, or explain one' },
  bays: { use: 'bays', help: 'List the bays with their spots (metres)' },
  spawn: {
    use: 'spawn TYPE [WHERE] [count=N] [asleep] [awake] [frozen] [target=WHO]',
    help: 'Spawn zombies (any type id: walker, charger, snacker, pillow...)',
  },
  clear: {
    use: 'clear [zombies|hazards|all]',
    help: 'Remove zombies and/or goo, fire and lures (default all)',
  },
  reset: {
    use: 'reset',
    help: 'Restart the room: traps, burst rooms, doors, zombies; everyone back to the hub',
  },
  god: { use: 'god [on|off] [WHO]', help: 'Survivors take no damage' },
  give: {
    use: 'give WHAT [WHO]',
    help: 'A weapon id, ammo, armor, a med (medkit, plaster, vitamins, cocoa), a throwable, or kit',
  },
  tp: { use: 'tp WHERE [WHO]', help: 'Teleport (a bay: its stand spot; bay.cam: its camera spot)' },
  hp: {
    use: 'hp N [WHO] [z=ID]',
    help: "Set health (stands a downed or dead survivor up); z=ID sets a zombie's",
  },
  difficulty: { use: 'difficulty easy|normal|hard|nightmare', help: 'Change the room difficulty' },
  survivors: { use: 'survivors N', help: 'Team size for scaling: adds or removes idle bench bots' },
  horde: {
    use: 'horde [SIZE] [WHERE]',
    help: 'A horde (SIZE x a full one), or SIZE walkers from WHERE',
  },
  trigger: {
    use: 'trigger trap|burst|step|boss|hide ID [WHERE] [mode=fuse|behind|dud|auto] [boss=ID] [brute] [horde] | trigger hides',
    help: "Set off a trap, burst a room (mode: arm its trigger instead), begin a step, bring a boss as Step.boss does, put an Under-Bed under a hide spot (hides: roll and fill every spot as an attempt's start does)",
  },
  quest: {
    use: 'quest escort|carry|split|quiet|ride|off',
    help: "Begin a quest bay's escort, carry, split, quiet or ride step (off: back to no objective)",
  },
  hazard: { use: 'hazard goo|fire [WHERE] [r=M] [life=S]', help: 'A goo puddle or a fire patch' },
  freeze: {
    use: 'freeze [on|off] [ZID...]',
    help: 'Freeze zombie AI (all, or the listed zombies)',
  },
  time: { use: 'time SCALE', help: 'Time scale (0.1 to 4)' },
  pause: { use: 'pause', help: 'Pause the world' },
  resume: { use: 'resume', help: 'Resume the world' },
  tick: { use: 'tick [N]', help: 'Run N fixed steps (1/30 s each) while paused' },
  events: {
    use: 'events [TYPE] [since=S] [limit=N] | events clear',
    help: 'Recorded events (room time, tick, event)',
  },
  state: { use: 'state [zombies|players|pins|traps|bursts|all]', help: 'What is in the room now' },
  bot: {
    use: 'bot add [NAME] [MODE] [ARG] | bot NAME MODE [ARG] | bot remove NAME|all',
    help: 'Bot teammates. Modes: stand, follow WHO, shove [WHO], shoot [ZID|nearest], goto WHERE; weapon=ID',
  },
  overlay: {
    use: 'overlay [on|off]',
    help: 'Server debug shapes for the client overlay (pin links, sight lines, module shapes)',
  },
};

/**
 * Debug shape kinds ('dshape' event, client/src/testoverlay.ts). Data layouts (metres, radians; yaw as shared/geom.ts):
 *  SPHERE [x, y, z, r] · RING [x, y, z, r] (flat, at height y) · CONE [x, y, z, yaw, half, len] (flat sector) ·
 *  SEG [x0, y0, z0, x1, y1, z1] · BOX [x0, y0, z0, x1, y1, z1] (axis-aligned).
 */
export const DSHAPE = { SPHERE: 0, RING: 1, CONE: 2, SEG: 3, BOX: 4 } as const;
