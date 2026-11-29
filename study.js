import { attachCases } from './cases.js?v=7';
import { atmosphere } from './atmosphere.js?v=7';
import { score } from './score.js?v=7';
import { compose } from './composition.js?v=7';
import { navigate } from './navigation.js?v=7';
import { contactFlower } from './flower.js?v=7';

const root = document.documentElement;
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = document.querySelector('.motion-toggle');
const sound = document.querySelector('.sound-toggle');
const theme = document.querySelector('.theme-toggle');
const entry = document.querySelector('.entry');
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
  sound.title = soundOn ? 'Mute interface sound' : 'Enable interface sound';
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
  motion.disabled = systemMotion.matches;
  motion.title = systemMotion.matches ? 'Motion reduced by system preference' : 'Toggle motion';
  if (!on) root.classList.remove('opening');
  updateScroll();
  document.dispatchEvent(new Event('motionchange'));
}

const initialMotion = stored('session', 'folio-motion');
setMotion(!systemMotion.matches && initialMotion !== 'off');
motion.addEventListener('click', () => {
  setMotion(!motionOn && !systemMotion.matches);
  stored('session', 'folio-motion', motionOn ? 'on' : 'off');
});
systemMotion.addEventListener('change', () => setMotion(!systemMotion.matches && stored('session', 'folio-motion') !== 'off'));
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

}

window.addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}, { passive: true });
window.addEventListener('resize', updateScroll);
new ResizeObserver(updateScroll).observe(document.querySelector('main'));

atmosphere(() => motionOn);
score(() => motionOn);
compose(() => motionOn);
contactFlower(() => motionOn);
const setCase = attachCases(() => motionOn);
navigate(() => motionOn, setCase, playCue);

if (root.classList.contains('opening')) {
  stored('session', 'folio-entered', 'yes');
  function reveal() {
    clearTimeout(timer);
    entry.classList.add('closing');
    root.classList.remove('opening');
    root.classList.add('introduced');
    setTimeout(() => entry.classList.remove('closing'), 520);
    entry.removeEventListener('pointerdown', reveal);
    document.removeEventListener('keydown', reveal);
  }
  const timer = setTimeout(reveal, Math.max(0, 2360 - performance.now()));
  entry.addEventListener('pointerdown', reveal);
  document.addEventListener('keydown', reveal);
}
