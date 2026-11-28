import { attachCases } from './cases.js?v=4.2';
import { atmosphere } from './atmosphere.js?v=4.1';

const root = document.documentElement;
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = document.querySelector('.motion-toggle');
const sound = document.querySelector('.sound-toggle');
const theme = document.querySelector('.theme-toggle');
const entry = document.querySelector('.entry');
const splice = document.querySelector('.splice');
const allLinks = [...document.querySelectorAll('nav a')];
const sections = allLinks.map(link => document.getElementById(link.hash.slice(1)));
let motionOn, audio, scrollFrame = 0;

function stored(scope, key, value) {
  try {
    const storage = window[scope + 'Storage'];
    if (value !== undefined) storage.setItem(key, value);
    return storage.getItem(key);
  } catch { return null; }
}

let soundOn = stored('local', 'folio-audio') === 'on';
function playCue(navigate = false) {
  if (!soundOn || !window.AudioContext) return;
  audio ||= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const tone = audio.createOscillator();
  const shape = audio.createGain();
  const t = audio.currentTime;
  tone.type = 'sine';
  tone.frequency.setValueAtTime(navigate ? 440 : 710, t);
  tone.frequency.exponentialRampToValueAtTime(navigate ? 220 : 330, t + .09);
  shape.gain.setValueAtTime(0, t);
  shape.gain.linearRampToValueAtTime(.085, t + .012);
  shape.gain.exponentialRampToValueAtTime(.001, t + .13);
  tone.connect(shape).connect(audio.destination);
  tone.start(t);
  tone.stop(t + .135);
}

function updateSound() {
  sound.setAttribute('aria-pressed', String(soundOn));
  sound.textContent = soundOn ? 'Sound on' : 'Sound off';
}
updateSound();
sound.addEventListener('click', () => {
  soundOn = !soundOn;
  stored('local', 'folio-audio', soundOn ? 'on' : 'off');
  updateSound();
  playCue();
});

function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
  document.querySelector('meta[name=theme-color]').content = dark ? '#080808' : '#fdfdfd';
  document.dispatchEvent(new Event('themechange'));
}
setTheme(root.dataset.theme === 'dark');
theme.addEventListener('click', () => {
  setTheme(root.dataset.theme !== 'dark');
  stored('local', 'folio-theme', root.dataset.theme);
});

function setMotion(on) {
  motionOn = on;
  root.dataset.motion = on ? 'on' : 'off';
  motion.setAttribute('aria-pressed', String(!on));
  if (!on) entry.hidden = true;
  updateScroll();
  document.dispatchEvent(new Event('motionchange'));
}

const initialMotion = stored('session', 'folio-motion');
setMotion(initialMotion === null ? !systemMotion.matches : initialMotion === 'on');
motion.addEventListener('click', () => {
  setMotion(!motionOn);
  stored('session', 'folio-motion', motionOn ? 'on' : 'off');
});
systemMotion.addEventListener('change', () => setMotion(!systemMotion.matches));
document.querySelector('.settings').hidden = false;

function updateScroll() {
  scrollFrame = 0;
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top < innerHeight * .42) active = index;
  });
  for (const [index, link] of allLinks.entries()) {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  const progress = scrollY / Math.max(1, root.scrollHeight - innerHeight);
  root.style.setProperty('--reading', Math.min(1, Math.max(0, progress)));
  if (motionOn) {
    const y = splice.getBoundingClientRect().top;
    const amount = Math.max(-1, Math.min(1, (innerHeight * .5 - y) / innerHeight));
    splice.style.setProperty('--travel', amount * Math.min(250, innerWidth * .29) + 'px');
  }
}

window.addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}, { passive: true });
window.addEventListener('resize', updateScroll);
new ResizeObserver(updateScroll).observe(document.querySelector('main'));

const observer = new IntersectionObserver(entries => {
  for (const item of entries) {
    if (!item.isIntersecting) continue;
    if (motionOn) item.target.animate(
      [{ opacity: .42, transform: 'translateY(32px)' }, { opacity: 1, transform: 'none' }],
      { duration: 760, easing: 'cubic-bezier(.19,.79,.25,1)' }
    );
    observer.unobserve(item.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
for (const section of document.querySelectorAll('.chapters .work-intro, .about-grid')) observer.observe(section);

function jump(id, smooth) {
  const target = document.getElementById(id);
  if (!target) return;
  if (target instanceof HTMLDetailsElement) target.open = true;
  target.scrollIntoView({ behavior: smooth && motionOn ? 'smooth' : 'instant' });
}

document.addEventListener('click', event => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#"]');
  if (link && !link.classList.contains('skip')) {
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    jump(link.hash.slice(1), true);
    playCue(true);
  } else if (event.target.closest('summary, button:not(.sound-toggle)')) {
    playCue();
  }
});
window.addEventListener('hashchange', () => jump(location.hash.slice(1) || 'index', false));

attachCases(() => motionOn);
atmosphere(() => motionOn);
if (location.hash) requestAnimationFrame(() => jump(location.hash.slice(1), false));

function reveal() {
  root.classList.add('intro-ready');
  entry.classList.add('leaving');
  setTimeout(() => { entry.hidden = true; }, 590);
}
if (motionOn && !location.hash && !stored('session', 'folio-entered')) {
  stored('session', 'folio-entered', 'yes');
  entry.hidden = false;
  root.classList.add('entering');
  const timeout = setTimeout(reveal, 2030);
  entry.addEventListener('pointerdown', () => { clearTimeout(timeout); reveal(); }, { once: true });
  document.addEventListener('keydown', () => { clearTimeout(timeout); reveal(); }, { once: true });
} else {
  root.classList.add('intro-ready');
}
