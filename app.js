import { works, products } from './data/works.js?v=30';
import { copy } from './data/copy.js?v=30';
import { pixelLayer } from './pixels.js?v=30';
import { caseSheet } from './sheet.js?v=30';
import { atmosphere } from './atmosphere.js?v=30';
import { score } from './score.js?v=30';
import { asciiPiece, butterfly, bloom, glowPalette } from './ascii.js?v=30';

const root = document.documentElement;
const $ = (s, n = document) => n.querySelector(s);
const $$ = (s, n = document) => [...n.querySelectorAll(s)];
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

function stored(scope, key, value) {
  try {
    const s = window[scope + 'Storage'];
    if (value !== undefined) s.setItem(key, value);
    return s.getItem(key);
  } catch { return null; }
}

/* ---------- state: language, theme, motion, sound ---------- */

let lang = root.lang === 'ru' ? 'ru' : 'en';
let motionOn = !systemMotion.matches;
let soundOn = stored('local', 'folio-audio') === 'on';
const t = key => copy[lang][key] ?? copy.en[key] ?? key;
const motion = () => motionOn;

function applyLanguage() {
  root.lang = lang;
  for (const node of $$('[data-i18n]')) {
    const value = t(node.dataset.i18n);
    if (typeof value === 'string') node.textContent = value;
  }
  for (const node of $$('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  $('.hero-hint').textContent = t(finePointer.matches ? 'hero.hint.keys' : 'hero.hint');
  document.dispatchEvent(new Event('langchange'));
}

$$('[data-lang]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.lang === lang) return;
  lang = b.dataset.lang;
  stored('local', 'folio-lang', lang);
  cue();
  if (motionOn) $('#main').animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  applyLanguage();
}));

let audio;
function context() {
  if (!window.AudioContext) return null;
  audio ||= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
}
function cue(nav = false) {
  if (!soundOn) return;
  const a = context();
  if (!a) return;
  const osc = a.createOscillator(), gain = a.createGain(), now = a.currentTime;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(nav ? 440 : 710, now);
  osc.frequency.exponentialRampToValueAtTime(nav ? 220 : 330, now + .09);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(.08, now + .012);
  gain.gain.exponentialRampToValueAtTime(.001, now + .13);
  osc.connect(gain).connect(a.destination);
  osc.start(now); osc.stop(now + .14);
}

const soundButton = $('.sound-toggle');
soundButton.setAttribute('aria-pressed', String(soundOn));
soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  stored('local', 'folio-audio', soundOn ? 'on' : 'off');
  soundButton.setAttribute('aria-pressed', String(soundOn));
  cue();
});

const themeButton = $('.theme-toggle');
function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
  $('meta[name=theme-color]').content = dark ? '#0a0a0a' : '#fdfdfd';
  document.dispatchEvent(new Event('themechange'));
}
setTheme(root.dataset.theme === 'dark');
themeButton.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  const apply = () => { setTheme(dark); stored('local', 'folio-theme', dark ? 'dark' : 'light'); };
  cue();
  if (!motionOn || !document.startViewTransition) { apply(); return; }
  const box = themeButton.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('theme-wiping');
  const vt = document.startViewTransition(apply);
  vt.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
    { duration: 620, easing: 'cubic-bezier(.67,.06,.28,1)', pseudoElement: '::view-transition-new(root)' }
  )).catch(() => {});
  vt.finished.finally(() => root.classList.remove('theme-wiping'));
});

// Motion follows the system setting.
systemMotion.addEventListener('change', () => {
  motionOn = !systemMotion.matches;
  root.dataset.motion = motionOn ? 'on' : 'off';
  document.dispatchEvent(new Event('motionchange'));
});

/* ---------- header: progress, active chapter ---------- */

const navLinks = $$('.bar-nav a');
const chapters = navLinks.map(a => document.getElementById(a.hash.slice(1)));
let scrollFrame = 0;
function onScroll() {
  scrollFrame = 0;
  const progress = scrollY / Math.max(1, root.scrollHeight - innerHeight);
  root.style.setProperty('--reading', Math.min(1, Math.max(0, progress)).toFixed(4));
  let active = -1;
  chapters.forEach((c, i) => { if (c.getBoundingClientRect().top < innerHeight * .45) active = i; });
  navLinks.forEach((a, i) => i === active ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
  drawGesture();
}
addEventListener('scroll', () => { scrollFrame ||= requestAnimationFrame(onScroll); }, { passive: true });
addEventListener('resize', () => { scrollFrame ||= requestAnimationFrame(onScroll); });

const moscow = (opts = {}) => {
  try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Moscow', ...opts }).formatToParts(new Date()); }
  catch { return null; }
};
const partsOf = parts => ({ h: parts?.find(p => p.type === 'hour')?.value ?? '--', m: parts?.find(p => p.type === 'minute')?.value ?? '--' });

/* ---------- hero: the name is a keyboard ---------- */

const heroName = $('.hero-name');
const keys = $('.keys');
// A minor pentatonic across the six letters, low to high.
const notes = { a: 220, k: 261.63, h: 293.66, i: 329.63, r: 392, o: 440 };
[...'akhiro'].forEach((ch, i) => {
  const k = document.createElement('span');
  k.className = 'key';
  k.textContent = ch;
  k.dataset.note = ch;
  k.style.setProperty('--i', i);
  keys.append(k);
});

function pluck(freq) {
  const a = context();
  if (!a) return;
  const now = a.currentTime;
  const out = a.createGain();
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 9, now);
  filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + .5);
  filter.Q.value = 3;
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(.16, now + .006);
  out.gain.exponentialRampToValueAtTime(.001, now + 1.3);
  const delay = a.createDelay(); delay.delayTime.value = .27;
  const feedback = a.createGain(); feedback.gain.value = .28;
  const wet = a.createGain(); wet.gain.value = .3;
  filter.connect(out);
  out.connect(a.destination);
  out.connect(delay); delay.connect(feedback).connect(delay); delay.connect(wet).connect(a.destination);
  for (const [type, detune, level] of [['sawtooth', -6, .5], ['triangle', 5, .8], ['sine', -1200, .5]]) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune; g.gain.value = level;
    o.connect(g).connect(filter);
    o.start(now); o.stop(now + 1.4);
  }
}

function press(key) {
  pluck(notes[key.dataset.note]);
  key.classList.add('is-on');
  clearTimeout(key._t);
  key._t = setTimeout(() => key.classList.remove('is-on'), 160);
  if (motionOn) key.animate([
    { transform: 'translateY(0) scale(1, 1)' },
    { transform: 'translateY(.05em) scale(1.06, .86)', offset: .18 },
    { transform: 'translateY(-.07em) scale(.97, 1.05)', offset: .5 },
    { transform: 'translateY(0) scale(1, 1)' }
  ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
keys.addEventListener('pointerdown', e => {
  const key = e.target.closest('.key');
  if (!key) return;
  e.preventDefault();
  press(key);
});
document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !$('#case').hidden) return;
  if (e.target.closest?.('input, textarea, [contenteditable]')) return;
  const key = $(`.key[data-note="${e.key.toLowerCase()}"]`);
  if (!key || heroName.getBoundingClientRect().bottom < 0) return;
  press(key);
});

// The name runs from edge to edge, but never pushes past the first screen.
function fitName() {
  const hero = $('.hero');
  const cs = getComputedStyle(hero);
  const room = hero.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  heroName.style.setProperty('--fit', '100px');
  const natural = $$('.key').reduce((s, k) => s + k.getBoundingClientRect().width, 0);
  const byWidth = 100 * room / Math.max(1, natural) * .965;
  const used = parseFloat(cs.paddingTop) + $('.hero-head').offsetHeight + $('.hero-foot').offsetHeight + 28;
  const screen = innerHeight - $('.bar').offsetHeight - (innerWidth <= 900 ? 46 : 0);
  const byHeight = (screen - used) / .8;
  heroName.style.setProperty('--fit', Math.max(byWidth * .55, Math.min(byWidth, byHeight)).toFixed(2) + 'px');
}
document.fonts.ready.then(fitName);
new ResizeObserver(fitName).observe($('.hero'));
fitName();

$('.clients').textContent = [...new Set(works.filter(w => w.side === 'a').map(w => w.client))]
  .filter(c => !['Colour of Mind', 'The Price of Attention', 'Sluzhenie', 'Different Cards', 'Personality Music'].includes(c))
  .join(', ');

/* ---------- interlude: what I am doing now, by the Moscow clock ---------- */

const status = { el: $('.status'), visible: false, task: '', progress: 0, timer: 0 };
function bucket() {
  const h = +partsOf(moscow()).h;
  if (Number.isNaN(h)) return 'day';
  return h < 7 ? 'night' : h < 12 ? 'morning' : h < 19 ? 'day' : 'evening';
}
function tickClock() {
  const { h, m } = partsOf(moscow());
  $('.status-h').textContent = h;
  $('.status-m').textContent = m;
  $('.contact-clock').textContent = `${t('contact.clock')} ${h}:${m}`;
}
tickClock();
setInterval(tickClock, 10000);

const GLYPHS = '#%&*+=<>/\\|01';
function scramble(node, text) {
  if (!motionOn) { node.textContent = text; return; }
  const start = performance.now(), dur = 520;
  const step = now => {
    const p = Math.min(1, (now - start) / dur);
    const done = Math.floor(text.length * p);
    let out = text.slice(0, done);
    const tail = text.slice(done).replace(/\S/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]);
    node.textContent = out;
    if (tail) { const s = document.createElement('span'); s.className = 'scramble'; s.textContent = tail.slice(0, 6); node.append(s, text.slice(done + 6)); }
    if (p < 1) requestAnimationFrame(step); else node.textContent = text;
  };
  requestAnimationFrame(step);
}
function nextTask(first) {
  const list = t('status.' + bucket());
  let next = list[(Math.random() * list.length) | 0];
  if (list.length > 1) while (next === status.task) next = list[(Math.random() * list.length) | 0];
  status.task = next;
  status.progress = first ? .47 : 0;
  scramble($('.status-task'), next);
  drawBar();
}
function drawBar() {
  const bar = $('.status-bar');
  const n = innerWidth < 620 ? 18 : 32;
  const filled = Math.round(status.progress * n);
  const b = document.createElement('b');
  b.textContent = '#'.repeat(filled);
  bar.replaceChildren('[', b, '.'.repeat(n - filled) + '] ' + String(Math.round(status.progress * 100)).padStart(3, ' ') + '%');
}
function runStatus() {
  clearTimeout(status.timer);
  if (!status.visible || !motionOn || document.hidden) return;
  status.timer = setTimeout(() => {
    status.progress = Math.min(1, status.progress + .025 + Math.random() * .035);
    drawBar();
    if (status.progress >= 1) setTimeout(() => { nextTask(); runStatus(); }, 700);
    else runStatus();
  }, 110 + Math.random() * 120);
}
new IntersectionObserver(([e]) => { status.visible = e.isIntersecting; runStatus(); }, { threshold: .2 }).observe(status.el);
document.addEventListener('visibilitychange', runStatus);
document.addEventListener('motionchange', runStatus);
document.addEventListener('langchange', () => { status.task = ''; nextTask(true); });

/* ---------- A-side index with a floating preview ---------- */

const aSide = works.filter(w => w.side === 'a');
const indexList = $('.index');
$('.work-count').textContent = String(aSide.length).padStart(2, '0');

function renderIndex() {
  indexList.replaceChildren(...aSide.map((work, i) => {
    const li = document.createElement('li');
    li.className = 'row';
    li.dataset.tags = work.tags.join(' ');
    li.innerHTML = `<a class="row-link" href="#${work.id}" data-case="${work.id}">
      <span class="row-num mono">${String(i + 1).padStart(2, '0')}</span>
      <span class="row-title"><span class="row-thumb" aria-hidden="true"><img src="${work.thumb}" alt="" loading="lazy" decoding="async"></span><span class="row-name"></span></span>
      <span class="row-kind mono"></span>
      <span class="row-format mono">${work.format}</span>
      <span class="row-go mono" aria-hidden="true">↗</span>
    </a>`;
    $('.row-name', li).textContent = work.title[lang];
    $('.row-kind', li).textContent = work.role[lang];
    return li;
  }));
  for (const b of $$('[data-filter]')) {
    const n = b.dataset.filter === 'all' ? aSide.length : aSide.filter(w => w.tags.includes(b.dataset.filter)).length;
    $('sup', b).textContent = n;
  }
  applyFilter(currentFilter, false);
}

let currentFilter = 'all';
function applyFilter(filter, animate = true) {
  currentFilter = filter;
  const rows = $$('.row', indexList);
  for (const b of $$('[data-filter]')) b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
  let n = 0;
  for (const row of rows) {
    const show = filter === 'all' || row.dataset.tags.split(' ').includes(filter);
    row.hidden = !show;
    if (show) $('.row-num', row).textContent = String(++n).padStart(2, '0');
  }
  if (!animate || !motionOn) return;
  rows.filter(r => !r.hidden).forEach((row, i) => {
    $('.row-name', row).animate([{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(.3em)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }],
      { duration: 560, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
}
$$('[data-filter]').forEach(b => b.addEventListener('click', () => { cue(); applyFilter(b.dataset.filter); }));

const peek = $('.peek');
const peekState = { x: 0, y: 0, tx: 0, ty: 0, frame: 0, id: '' };
function movePeek() {
  peekState.frame = 0;
  const k = motionOn ? .2 : 1;
  peekState.x += (peekState.tx - peekState.x) * k;
  peekState.y += (peekState.ty - peekState.y) * k;
  peek.style.setProperty('--px', peekState.x.toFixed(1) + 'px');
  peek.style.setProperty('--py', peekState.y.toFixed(1) + 'px');
  if (Math.abs(peekState.tx - peekState.x) + Math.abs(peekState.ty - peekState.y) > .5) peekState.frame = requestAnimationFrame(movePeek);
}
indexList.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const link = e.target.closest('.row-link');
  if (!link) { peek.classList.remove('is-on'); return; }
  const work = works.find(w => w.id === link.dataset.case);
  if (peekState.id !== work.id) { peekState.id = work.id; peek.src = work.poster[0]; }
  const w = peek.offsetWidth, h = peek.offsetHeight;
  peekState.tx = Math.min(innerWidth - w - 12, e.clientX + 28);
  peekState.ty = Math.max(12, Math.min(innerHeight - h - 12, e.clientY - h / 2));
  if (!peek.classList.contains('is-on')) { peekState.x = peekState.tx; peekState.y = peekState.ty; peek.classList.add('is-on'); }
  peekState.frame ||= requestAnimationFrame(movePeek);
});
indexList.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
addEventListener('scroll', () => peek.classList.remove('is-on'), { passive: true });

/* ---------- about: numbers from the work list, services ---------- */

const bSide = works.filter(w => w.side === 'b');
const factValue = key => key === 'a' ? aSide.length : key === 'b' ? bSide.length : key === 'p' ? products.length : key;
function renderFacts() {
  $('.facts').replaceChildren(...t('facts').map(([label, key]) => {
    const li = document.createElement('li');
    li.className = 'fact';
    const b = document.createElement('b');
    b.textContent = String(factValue(key)).padStart(2, '0');
    b.dataset.value = factValue(key);
    const s = document.createElement('span');
    s.className = 'mono';
    s.textContent = label;
    li.append(b, s);
    return li;
  }));
}
let factsCounted = false;
new IntersectionObserver(([e], obs) => {
  if (!e.isIntersecting || factsCounted) return;
  factsCounted = true;
  obs.disconnect();
  if (!motionOn) return;
  for (const b of $$('.fact b')) {
    const end = +b.dataset.value, start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / 1100);
      b.textContent = String(Math.round(end * (1 - (1 - p) ** 3))).padStart(2, '0');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}, { threshold: .4 }).observe($('.facts'));

function renderServices() {
  $('.services').replaceChildren(...t('services').map((name, i) => {
    const li = document.createElement('li');
    li.className = 'svc';
    const n = document.createElement('i');
    n.textContent = String(i + 1).padStart(2, '0');
    li.append(n, name);
    return li;
  }));
}

/* ---------- B-side collage ---------- */

$('.bside-count').textContent = String(bSide.length + products.length).padStart(2, '0');

function renderCollage() {
  const tiles = bSide.map((work, i) => {
    const a = document.createElement('a');
    a.className = `tile tile-${work.id}`;
    a.href = '#' + work.id;
    a.dataset.case = work.id;
    const pics = work.collage || [work.thumb];
    a.innerHTML = `<span class="tile-media">${pics.map(src => `<img src="${src}" alt="" loading="lazy" decoding="async">`).join('')}</span>
      <span class="tile-cap"><b class="mono">b${String(i + 1).padStart(2, '0')}</b> <span class="tile-name"></span> <span class="tile-kind mono"></span></span>
      <span class="tile-text"></span>`;
    return a;
  });
  const product = products[0];
  const slub = document.createElement('a');
  slub.className = 'tile tile-product';
  slub.href = product.href;
  slub.innerHTML = `<span class="product-mark">${product.title}</span><span class="loop-study" aria-hidden="true"><span></span></span>
    <span class="tile-cap mono"><b></b> <span class="product-kind"></span></span><span class="product-text"></span>`;
  const by = id => tiles.find(tile => tile.dataset.case === id);
  $('.collage').replaceChildren(by('cover-music'), by('qquali'), slub, by('podshar'), by('field-notes'));
  updateCollageText();
}

function updateCollageText() {
  for (const tile of $$('.tile[data-case]')) {
    const work = works.find(w => w.id === tile.dataset.case);
    $('.tile-name', tile).textContent = work.title[lang];
    $('.tile-kind', tile).textContent = work.kind[lang];
    $('.tile-text', tile).textContent = work.text[lang];
  }
  const slub = $('.tile-product');
  $('.product-kind', slub).textContent = products[0].kind[lang];
  $('.product-text', slub).textContent = products[0].text[lang];
  $('.tile-cap b', slub).textContent = t('bside.products');
}

/* ---------- gesture between sides ---------- */

const gesturePath = $('.gesture-path');
let gestureLength = 0;
(function buildGesture() {
  // A hand-like line: a slow drift with loops of different sizes, crossing the whole width.
  let d = 'M -40 300', x = -40, y = 300;
  const loops = [[120, 70, .9], [90, 130, 1.4], [180, 60, .6], [70, 150, 1.8], [140, 90, 1.1], [100, 120, 1.6], [160, 75, .8], [80, 140, 1.3], [200, 60, .7]];
  for (const [dx, r, k] of loops) {
    const nx = x + dx + 60, ny = 260 + Math.sin(x * .004) * 120;
    d += ` C ${x + dx * .4} ${y - r * k}, ${nx + r} ${ny - r * 1.2}, ${nx} ${ny}`;
    d += ` C ${nx - r * .9} ${ny + r * .8}, ${nx - r * .2} ${ny + r * 1.1}, ${nx + dx * .5} ${ny + r * .2}`;
    x = nx + dx * .5; y = ny + r * .2;
  }
  d += ` C ${x + 120} ${y - 80}, ${x + 160} ${y + 60}, 1660 ${y}`;
  gesturePath.setAttribute('d', d);
  gestureLength = gesturePath.getTotalLength();
  gesturePath.style.strokeDasharray = gestureLength;
})();
function drawGesture() {
  const box = $('.gesture').getBoundingClientRect();
  const p = motionOn ? Math.min(1, Math.max(0, (innerHeight - box.top) / (innerHeight * .9 + box.height * .4))) : 1;
  gesturePath.style.strokeDashoffset = (gestureLength * (1 - p)).toFixed(1);
}

/* ---------- case sheet and routing ---------- */

const sheetRoot = $('#case');
const sheet = caseSheet({ root: sheetRoot, lang: () => lang, t, motionOn: motion });
const pixels = pixelLayer();
let returnFocus, returnScroll = 0, opening = false;

function loadImage(src) {
  return new Promise(resolve => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function openCase(id, from, push = true) {
  if (!sheet.has(id) || opening) return;
  opening = true;
  cue(true);
  peek.classList.remove('is-on');
  returnFocus = from || document.activeElement;
  if (sheetRoot.hidden) returnScroll = scrollY;
  if (push && location.hash !== '#' + id) history.pushState({ case: id }, '', '#' + id);
  const image = motionOn ? await Promise.race([loadImage(sheet.poster(id)), new Promise(r => setTimeout(() => r(null), 260))]) : null;
  await pixels.swap(() => {
    sheet.render(id);
    sheetRoot.hidden = false;
    root.classList.add('case-open');
    $('#main').inert = true;
    $('.bar').inert = true;
  }, { image, motion: motionOn });
  sheetRoot.focus({ preventScroll: true });
  if (motionOn) $('.case-title', sheetRoot)?.animate([{ transform: 'translateY(30%)', clipPath: 'inset(0 0 100% 0)' }, { transform: 'none', clipPath: 'inset(0 0 0 0)' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
  opening = false;
}

async function closeCase(push = true, target) {
  if (sheetRoot.hidden) return;
  cue(true);
  const to = target || (sheet.current?.side === 'b' ? '#b-side' : '#work');
  if (push) history.pushState({}, '', to);
  await pixels.swap(() => {
    sheet.stop();
    sheetRoot.hidden = true;
    sheetRoot.replaceChildren();
    root.classList.remove('case-open');
    $('#main').inert = false;
    $('.bar').inert = false;
    scrollTo(0, returnScroll);
  }, { motion: motionOn });
  returnFocus?.focus?.({ preventScroll: true });
}

sheetRoot.tabIndex = -1;

document.addEventListener('click', e => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const product = e.target.closest('.tile-product');
  if (product) {
    // Leave for the product page through the same square cells; remember where we were.
    e.preventDefault();
    stored('session', 'folio-return', String(scrollY));
    cue(true);
    if (!motionOn) { location.assign(product.href); return; }
    pixels.cover().then(() => location.assign(product.href));
    return;
  }
  const close = e.target.closest('[data-close]');
  if (close) { e.preventDefault(); closeCase(true, close.getAttribute('href')); return; }
  const trigger = e.target.closest('a[data-case]');
  if (trigger) {
    e.preventDefault();
    if (!sheetRoot.hidden) {
      // Next case inside the sheet: keep the layer, swap the content.
      const id = trigger.dataset.case;
      history.pushState({ case: id }, '', '#' + id);
      loadImage(sheet.poster(id)).then(image => pixels.swap(() => sheet.render(id), { image, motion: motionOn }));
      cue(true);
      return;
    }
    openCase(trigger.dataset.case, trigger);
    return;
  }
  const anchor = e.target.closest('a[href^="#"]');
  if (anchor && !anchor.matches('.skip')) {
    const target = document.getElementById(anchor.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    cue(true);
    history.pushState({}, '', anchor.hash);
    if (anchor.hash === '#top') scrollTo({ top: 0, behavior: motionOn ? 'smooth' : 'instant' });
    else target.scrollIntoView({ behavior: motionOn && Math.abs(target.getBoundingClientRect().top) < innerHeight * 3 ? 'smooth' : 'instant' });
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheetRoot.hidden) { e.preventDefault(); closeCase(); }
});

// Old addresses from the previous version keep working.
const aliases = { music: 'work', products: 'b-side', index: 'top', colour: 'colour-of-mind' };

function route() {
  if (aliases[location.hash.slice(1)]) history.replaceState(history.state, '', '#' + aliases[location.hash.slice(1)]);
  const id = location.hash.slice(1);
  if (sheet.has(id)) {
    if (sheetRoot.hidden) openCase(id, null, false);
    else if (sheet.current?.id !== id) pixels.swap(() => sheet.render(id), { motion: motionOn });
  } else {
    if (!sheetRoot.hidden) closeCase(false, location.hash || '#work');
    else if (id === 'slub') location.replace('./products/slub/');
    else if (id && document.getElementById(id)) document.getElementById(id).scrollIntoView();
  }
}
addEventListener('popstate', route);
addEventListener('hashchange', route);

/* ---------- start ---------- */

renderIndex();
renderFacts();
renderServices();
renderCollage();
applyLanguage();
nextTask(true);
document.addEventListener('langchange', () => {
  for (const row of $$('.row', indexList)) {
    const work = works.find(w => w.id === $('.row-link', row).dataset.case);
    $('.row-name', row).textContent = work.title[lang];
    $('.row-kind', row).textContent = work.role[lang];
  }
  renderFacts();
  renderServices();
  updateCollageText();
  tickClock();
  sheet.rerender();
  requestAnimationFrame(fitName);
});

atmosphere(motion);
score(motion);
const cell = (lo, hi, div) => w => Math.max(lo, Math.min(hi, w / div));
asciiPiece($('.metamorph-canvas'), butterfly(), { motionOn: motion, palette: glowPalette(), size: cell(7, 12, 120) });
asciiPiece($('.contact-flower canvas'), bloom(), { motionOn: motion, palette: glowPalette(), size: cell(7, 11, 80) });
onScroll();

if (aliases[location.hash.slice(1)]) history.replaceState(null, '', '#' + aliases[location.hash.slice(1)]);

history.scrollRestoration = 'manual';
const back = stored('session', 'folio-return');
if (back !== null && !location.hash) {
  sessionStorage.removeItem('folio-return');
  requestAnimationFrame(() => scrollTo(0, +back));
}
addEventListener('pageshow', e => { if (e.persisted) pixels.cancel(); });
if (location.hash && sheet.has(location.hash.slice(1))) openCase(location.hash.slice(1), null, false);
else if (location.hash === '#slub') location.replace('./products/slub/');
else if (location.hash && document.getElementById(location.hash.slice(1))) requestAnimationFrame(() => document.getElementById(location.hash.slice(1)).scrollIntoView());

// First load: the sheet assembles out of square cells, once per session.
if (motionOn && !location.hash && !stored('session', 'folio-entered')) {
  stored('session', 'folio-entered', 'yes');
  root.classList.add('entering');
  document.fonts.ready.then(() => {
    root.classList.remove('entering');
    pixels.reveal({ duration: 760 });
    root.classList.add('entered');
  });
}
