// The access-code screen of a private hosted TripWeaver (TRIPWEAVER_PASSWORD on the server).
// Shared by the desktop and the phone layouts.
import { api } from './api.js';
import { prefs, updatePrefs } from './clientprefs.js';
import { html } from './ui.js';
import { icon } from './icons.js';

export function showLock() {
  if (document.getElementById('lock')) return;
  const tried = !!prefs().access;
  const el = document.createElement('div');
  el.id = 'lock'; el.className = 'lock';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lockTitle');
  el.innerHTML = String(html`<form class="lock-card" id="lockForm" autocomplete="off">
    <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="var(--night)"/><path d="M7 27 L14 17 L19 23 L25 12 L33 27" fill="none" stroke="var(--sun)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M7 31 H33" stroke="var(--blue-hour-2)" stroke-width="2.6" stroke-linecap="round"/></svg>
    <h1 id="lockTitle">This TripWeaver is private</h1>
    <p>Enter the access code you were given. It is saved in this browser, so you only enter it once.</p>
    <label class="field"><span>Access code</span><input class="input" name="code" type="password" required autofocus enterkeyhint="go"></label>
    <p class="lock-err" id="lockErr" role="alert">${tried ? 'That code did not work. Check it and try again.' : ''}</p>
    <button class="btn big" type="submit">${icon('lock')}Open TripWeaver</button>
  </form>`);
  document.body.append(el);
  document.body.classList.add('locked');
  const form = el.querySelector('#lockForm');
  form.code.focus();
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const code = form.code.value.trim(); if (!code) return;
    const btn = form.querySelector('button'); btn.disabled = true;
    updatePrefs({ access: code });
    try {
      const h = await api('/api/health');
      if (h.unlocked) { location.reload(); return; }
      el.querySelector('#lockErr').textContent = 'That code did not work. Check it and try again.';
      form.code.select();
    } catch (err) { el.querySelector('#lockErr').textContent = err.message; }
    btn.disabled = false;
  });
}

// Show the screen when the server says the code is missing or wrong (at start, or on any request).
export function watchLock(health) {
  window.addEventListener('tw-locked', () => showLock());
  if (health?.locked && !health.unlocked) { showLock(); return true; }
  return false;
}
