// Which layout this browser gets: 'mobile', 'desktop', or '' to let the site pick by device.
// Kept in a cookie so the app's address stays the same; the server (or Vercel) serves the matching page.
// Pages that exist on one layout only, and where they live on the other: the phone's More tab holds the
// settings, its Now tab is the desktop's Conditions page.
const TO_DESKTOP = { '#/more': '#/settings', '#/now': '#/conditions' };
const TO_PHONE = { '#/conditions': '#/now' };
export function pageFor(mode, hash = location.hash) {
  const [path, qs] = (hash || '#/').split('?');
  const map = mode === 'desktop' ? TO_DESKTOP : mode === 'mobile' ? TO_PHONE : {};
  return (map[path] || path) + (qs ? `?${qs}` : '');
}
export function setLayout(mode) {
  document.cookie = mode ? `tw-ui=${mode}; path=/; max-age=31536000; samesite=lax` : 'tw-ui=; path=/; max-age=0; samesite=lax';
  // the page at "/" is chosen by the server on each load, so load it again at the matching page
  const hash = pageFor(mode);
  history.replaceState(null, '', `/${hash === '#/' ? '' : hash}`);
  location.reload();
}
export const chosenLayout = () => /(?:^|;\s*)tw-ui=(mobile|desktop)/.exec(document.cookie)?.[1] || '';
