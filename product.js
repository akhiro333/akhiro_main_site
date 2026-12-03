// Product pages: the language, theme, round cursor and the way back that they share with the main page.
// What a product page shows of its own lives next to it (products/slub/slub.js).
import { cursor } from './cursor.js?v=32';
import { wipeIn, wipeTo } from './wipe.js?v=32';

const root = document.documentElement;
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionOn = () => root.dataset.motion !== 'off';
systemMotion.addEventListener('change', () => { root.dataset.motion = systemMotion.matches ? 'off' : 'on'; });
let lang = root.lang === 'ru' ? 'ru' : 'en';

function applyLanguage() {
  root.lang = lang;
  for (const node of document.querySelectorAll('[data-t-en]')) node.hidden = lang !== 'en';
  for (const node of document.querySelectorAll('[data-t-ru]')) node.hidden = lang !== 'ru';
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  document.dispatchEvent(new CustomEvent('folio:lang', { detail: lang }));
}
for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => {
  if (b.dataset.lang === lang) return;
  lang = b.dataset.lang;
  try { localStorage.setItem('folio-lang', lang); } catch {}
  if (motionOn()) document.querySelector('main')?.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  applyLanguage();
});
applyLanguage();

function applyTheme() {
  const dark = root.dataset.theme === 'dark';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#ffffff');
  for (const b of document.querySelectorAll('[data-theme-toggle]')) b.setAttribute('aria-pressed', String(dark));
}
for (const b of document.querySelectorAll('[data-theme-toggle]')) b.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('folio-theme', root.dataset.theme); } catch {}
  applyTheme();
  document.dispatchEvent(new CustomEvent('folio:theme', { detail: root.dataset.theme }));
});
applyTheme();

// The way back to the portfolio: the pink panel comes down, the main page opens on the Slub block under it.
for (const back of document.querySelectorAll('[data-back]')) back.addEventListener('click', e => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  wipeTo(new URL('../../?v=32#slub-block', location.href).href, { colour: '#ff005e', ink: '#000', label: 'akhiro', dir: -1, motion: motionOn() });
});

cursor(motionOn);

// Arriving from the portfolio, the pink panel is already up and slides away. A direct visit gets the square cells.
const arrived = wipeIn({ motion: motionOn() });
root.classList.toggle('via-wipe', arrived);
if (!arrived && motionOn()) import('./pixels.js?v=32').then(m => m.pixelLayer().reveal({ duration: 520 })).catch(() => {});
