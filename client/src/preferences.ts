// Some privacy settings throw on the property lookup itself. Personal
// values (e.g. a player name) are never copied to browser history.
export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Only for display options that must survive a full renderer reload when
// storage is blocked or full. Keep them in this tab's current history entry.
// Room links never include these overrides.
function temporary(): Record<string, string> | undefined {
  try {
    return history.state?.chibiDisplay;
  } catch {
    return undefined;
  }
}
export function temporaryDisplay(key: string): boolean {
  return typeof temporary()?.[key] === 'string';
}
export function displayOption(key: string): string | null {
  const value = temporary()?.[key];
  return typeof value === 'string' ? value : readLocal(key);
}
export function saveDisplayOption(key: string, value: string): void {
  let saved = false;
  try {
    localStorage.setItem(key, value);
    saved = readLocal(key) === value;
  } catch {
    // Quota exceeded or storage disabled
  }
  const previous = temporary();
  if (saved && previous?.[key] === undefined) return;
  try {
    const chibiDisplay = { ...previous };
    if (saved) delete chibiDisplay[key];
    else chibiDisplay[key] = value;
    history.replaceState({ ...history.state, chibiDisplay }, '');
  } catch {
    // The selector re-reads the choice before committing to a reload.
  }
}

export function reloadDisplay(url: URL): void {
  // location.replace(newUrl) would discard this tab's temporary settings.
  if (url.href !== location.href) history.replaceState(history.state, '', url.href);
  location.reload();
}
