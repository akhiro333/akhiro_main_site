// Product pages: same name, language, theme and cursor trail as the main page.
import { atmosphere } from './atmosphere.js?v=30';
import { pixelLayer } from './pixels.js?v=30';

const root = document.documentElement;
const motionOn = () => root.dataset.motion !== 'off';
let lang = root.lang === 'ru' ? 'ru' : 'en';

function applyLanguage() {
  root.lang = lang;
  for (const node of document.querySelectorAll('[data-t-en]')) node.hidden = lang !== 'en';
  for (const node of document.querySelectorAll('[data-t-ru]')) node.hidden = lang !== 'ru';
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
}
for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => {
  lang = b.dataset.lang;
  try { localStorage.setItem('folio-lang', lang); } catch {}
  applyLanguage();
});
applyLanguage();
document.querySelector('meta[name=theme-color]').content = root.dataset.theme === 'dark' ? '#0a0a0a' : '#fdfdfd';

atmosphere(motionOn);

// Back returns to the exact place on the main page when we came from there.
const back = document.querySelector('[data-back]');
back.addEventListener('click', e => {
  if (document.referrer && new URL(document.referrer).pathname === new URL(back.href).pathname && history.length > 1) {
    e.preventDefault();
    history.back();
  }
});

if (motionOn()) {
  pixelLayer().reveal({ duration: 520 });
  document.querySelector('.product-title').animate(
    [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(12%)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }],
    { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' }
  );
}
