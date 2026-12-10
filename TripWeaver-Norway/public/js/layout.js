// Which layout this browser gets: 'mobile', 'desktop', or '' to let the site pick by device.
// Kept in a cookie so the app's address stays the same; the server (or Vercel) serves the matching page.
export function setLayout(mode) {
  document.cookie = mode ? `tw-ui=${mode}; path=/; max-age=31536000; samesite=lax` : 'tw-ui=; path=/; max-age=0; samesite=lax';
  // the page at "/" is chosen by the server on each load; a new hash alone would not load it again
  if (location.pathname === '/') location.reload();
  else location.replace(`/${location.hash}`);
}
export const chosenLayout = () => /(?:^|;\s*)tw-ui=(mobile|desktop)/.exec(document.cookie)?.[1] || '';
