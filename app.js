import { works, products } from './data/works.js?v=32';
import { copy, links } from './data/copy.js?v=32';
import { pixelLayer } from './pixels.js?v=32';
import { caseSheet } from './sheet.js?v=32';
import { atmosphere } from './atmosphere.js?v=32';
import { beat } from './beat.js?v=32';
import { asciiPiece, bloom, glowPalette } from './ascii.js?v=32';
import { growth } from './growth.js?v=32';
import { thread } from './thread.js?v=32';
import { drip } from './drip.js?v=32';
import { cursor } from './cursor.js?v=32';
import { wipeTo, wipeIn } from './wipe.js?v=32';

// The cursor trail (atmosphere.js) is kept but switched off: the round cursor took its place.
const TRAIL = false;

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

// A word whose letters move one by one: each letter becomes a span that knows its place.
function letterSpans(node) {
  const text = node.textContent;
  node.replaceChildren(...[...text].map((ch, i) => {
    const span = document.createElement('i');
    span.textContent = ch;
    span.style.setProperty('--i', i);
    return span;
  }));
  node.setAttribute('aria-label', text);
  return [...node.children];
}
// The last word of the interlude grows: every letter is larger than the one before, four times over the word.
function growWord(node) {
  const spans = letterSpans(node);
  spans.forEach((span, i) => {
    const size = 4 ** (i / Math.max(1, spans.length - 1));
    span.style.fontSize = size.toFixed(3) + 'em';
  });
  // a vine leaves the full stop
  spans.at(-1).dataset.sprout = 'top -86 .62';
}

// In copy, _underscores_ mark the letters set in the hairline weight.
function setText(node, value) {
  if (!value.includes('_')) { node.textContent = value; return; }
  node.replaceChildren(...value.split('_').map((part, i) => {
    if (i % 2 === 0) return part;
    const thin = document.createElement('span');
    thin.className = 'thin';
    thin.textContent = part;
    return thin;
  }));
}

function applyLanguage() {
  root.lang = lang;
  for (const node of $$('[data-i18n]')) {
    const value = t(node.dataset.i18n);
    if (typeof value === 'string') setText(node, value);
  }
  for (const node of $$('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  $('.hero-hint span').textContent = t(finePointer.matches ? 'hero.hint' : 'hero.hint.touch');
  $('.interlude-hint span').textContent = t(finePointer.matches ? 'meta.hint' : 'meta.hint.touch');
  letterSpans($('.wave'));
  growWord($('.grow'));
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
  $('meta[name=theme-color]').content = dark ? '#000000' : '#ffffff';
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
const progressTag = $('.bar-progress b');
let scrollFrame = 0;
function onScroll() {
  scrollFrame = 0;
  const progress = scrollY / Math.max(1, root.scrollHeight - innerHeight);
  const reading = Math.min(1, Math.max(0, progress));
  root.style.setProperty('--reading', reading.toFixed(4));
  progressTag.textContent = String(Math.round(reading * 100)).padStart(3, '0');
  let active = -1;
  chapters.forEach((c, i) => { if (c.getBoundingClientRect().top < innerHeight * .45) active = i; });
  navLinks.forEach((a, i) => i === active ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
  const flipBox = flip.getBoundingClientRect();
  flip.style.setProperty('--flip', (motionOn ? Math.min(1, Math.max(0, (innerHeight * .94 - flipBox.top) / (innerHeight * .5 + flipBox.height * .6))) : 1).toFixed(4));
  if (finePointer.matches) { if (shelf.on) aimShelf(shelf.y); }
  else {
    sweepStair();
    const list = indexList.getBoundingClientRect();
    aimShelf(innerHeight * .5, list.top < innerHeight * .5 && list.bottom > innerHeight * .5);
  }
}
addEventListener('scroll', () => { scrollFrame ||= requestAnimationFrame(onScroll); }, { passive: true });
addEventListener('resize', () => { scrollFrame ||= requestAnimationFrame(onScroll); });

const moscow = (opts = {}) => {
  try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Moscow', ...opts }).formatToParts(new Date()); }
  catch { return null; }
};
const partsOf = parts => ({ h: parts?.find(p => p.type === 'hour')?.value ?? '--', m: parts?.find(p => p.type === 'minute')?.value ?? '--' });

/* ---------- hero: the name climbs toward the cursor like a staircase ---------- */

const heroName = $('.hero-name');
const keys = $('.keys');
// The i is set without its dot (ı): the dot is a ball of its own, see below.
const letters = [...'akhıro'].map((ch, i) => {
  const key = document.createElement('span');
  key.className = 'key';
  const inner = document.createElement('span');
  inner.className = 'key-in';
  inner.textContent = ch;
  inner.style.setProperty('--i', i);
  const base = document.createElement('i');
  base.className = 'key-base';
  inner.append(base);
  key.append(inner);
  keys.append(key);
  return { el: key, inner, base, ch, y: 0, cx: 0, cy: 0, bx: 0, by: 0 };
});
const stair = { x: 0, y: 0, on: false, finger: false, frame: 0, h: 100, size: 100, last: 0 };

function measureStair() {
  stair.size = parseFloat(getComputedStyle(heroName).fontSize);
  stair.h = stair.size * .74;
  const frame = heroName.getBoundingClientRect();
  for (const letter of letters) {
    const box = letter.el.getBoundingClientRect();
    letter.cx = box.left + box.width / 2 + scrollX;
    letter.cy = box.top + box.height / 2 + scrollY - letter.y;
    // glyph origin and baseline, in the name's own box (the entrance moves the inner span, so it is read relative to it)
    letter.bx = box.left - frame.left;
    letter.by = box.top - frame.top - letter.y + letter.base.getBoundingClientRect().top - letter.inner.getBoundingClientRect().top;
  }
  sizeBall();
}
// Each letter rises by a bell curve of its distance to the cursor, and eases there.
function stepStair(now) {
  stair.frame = 0;
  const k = 1 - Math.pow(.88, Math.min(50, now - stair.last || 16) / 16.67);
  stair.last = now;
  let moving = false;
  for (const letter of letters) {
    const dx = (stair.x - letter.cx) / (stair.h * .7), dy = (stair.y - letter.cy) / (stair.h * 1.1);
    const target = stair.on && motionOn ? -Math.exp(-(dx * dx + dy * dy)) * stair.h * .12 : 0;
    letter.y += (target - letter.y) * k;
    if (Math.abs(target - letter.y) < .04) letter.y = target; else moving = true;
    letter.el.style.transform = `translate3d(0, ${letter.y.toFixed(2)}px, 0)`;
  }
  if (ball.rest) placeBall(ball.rest());
  if (moving) stair.frame = requestAnimationFrame(stepStair);
}
function aimStair(x, y, on = true) {
  stair.x = x + scrollX; stair.y = y + scrollY; stair.on = on;
  if (!stair.frame) { stair.last = performance.now(); stair.frame = requestAnimationFrame(stepStair); }
}
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && scrollY < innerHeight * 1.5) aimStair(e.clientX, e.clientY);
}, { passive: true });
root.addEventListener('pointerleave', () => aimStair(0, -1e5, false));
// Phone: a finger on the name plays it directly; otherwise the step travels along the name with the scroll.
heroName.addEventListener('touchstart', e => { stair.finger = true; aimStair(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
heroName.addEventListener('touchmove', e => aimStair(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
for (const type of ['touchend', 'touchcancel']) heroName.addEventListener(type, () => { stair.finger = false; sweepStair(); }, { passive: true });
function sweepStair() {
  if (stair.finger) return;
  const box = heroName.getBoundingClientRect();
  if (box.bottom < 0 || scrollY < 6) { aimStair(0, -1e5, false); return; }
  const travelled = Math.min(1, scrollY / Math.max(1, box.bottom + scrollY - innerHeight * .25));
  aimStair(box.left + box.width * (.06 + .88 * travelled), box.top + box.height / 2);
}

/* ---------- the dot of the i: a pink ball that goes for a walk along the name ---------- */

// Where the ink of a glyph is: its top, the middle of that top, and (for i) the dot. In em, from the baseline and the glyph origin.
const inks = new Map();
function ink(ch, weight) {
  const id = ch + weight;
  if (inks.has(id)) return inks.get(id);
  const S = 160, pad = 50, base = Math.round(S * 1.1);
  const canvas = document.createElement('canvas');
  canvas.width = S + pad * 2; canvas.height = Math.round(S * 1.45);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.font = `${weight} ${S}px "Folio Sans"`;
  g.fillText(ch, pad, base);
  const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height);
  const rows = [];
  for (let y = 0; y < height; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 96) { if (l < 0) l = x; r = x; }
    rows.push(l < 0 ? null : [l, r]);
  }
  const top = rows.findIndex(Boolean);
  if (top < 0) return null;
  let gap = top;
  while (rows[gap]) gap++;
  const band = rows.slice(top, top + Math.max(2, Math.round(S * .04))).filter(Boolean);
  const blob = rows.slice(top, gap);
  const result = {
    top: (base - top) / S,
    cx: (band.reduce((sum, [l, r]) => sum + (l + r) / 2, 0) / band.length - pad) / S,
    dot: { w: Math.max(...blob.map(([l, r]) => r - l + 1)) / S, cx: (blob.reduce((sum, [l, r]) => sum + (l + r) / 2, 0) / blob.length - pad) / S, cy: (base - (top + gap) / 2) / S }
  };
  inks.set(id, result);
  return result;
}

const ball = { el: $('.ball'), r: 0, ready: false, busy: false, seen: false, timer: 0, rest: null, dot: null, tops: [] };
function sizeBall() {
  if (!ball.ready) return;
  ball.r = ball.dot.w * stair.size / 2;
  ball.el.style.width = ball.el.style.height = (ball.r * 2).toFixed(2) + 'px';
  if (ball.rest) placeBall(ball.rest());
}
const spot = i => () => ({ x: letters[i].bx + ball.tops[i].cx * stair.size, y: letters[i].by + letters[i].y - ball.tops[i].top * stair.size - ball.r });
const home = () => ({ x: letters[3].bx + ball.dot.cx * stair.size, y: letters[3].by + letters[3].y - ball.dot.cy * stair.size });
function placeBall(p, sx = 1, sy = 1) {
  ball.el.style.transform = `translate3d(${(p.x - ball.r).toFixed(2)}px, ${(p.y - ball.r).toFixed(2)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}
// One hop: a parabola between two places that may themselves be moving, a little stretch in the air, a squash on landing.
function hop(from, to, { lift, time, ease = u => u } = {}) {
  return new Promise(resolve => {
    const a = from(), b = to(), distance = Math.hypot(b.x - a.x, b.y - a.y);
    const T = time ?? Math.min(700, 320 + distance * .5), up = lift ?? Math.max(stair.size * .12, distance * .3);
    const start = performance.now();
    ball.rest = null;
    const fly = now => {
      const u = Math.min(1, (now - start) / T), p = from(), q = to(), e = ease(u), arc = 4 * u * (1 - u);
      placeBall({ x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e - up * arc }, 1 - .1 * arc, 1 + .14 * arc);
      if (u < 1) return requestAnimationFrame(fly);
      const landed = performance.now();
      const squash = now => {
        const v = Math.min(1, (now - landed) / 170), s = Math.sin(v * Math.PI);
        placeBall(to(), 1 + .22 * s, 1 - .28 * s);
        if (v < 1) requestAnimationFrame(squash); else { ball.rest = to; resolve(); }
      };
      requestAnimationFrame(squash);
    };
    requestAnimationFrame(fly);
  });
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Letters by index: a0 k1 h2 ı3 r4 o5.
const ROUTES = [[4, 5, 4], [2, 1, 2], [4, 5, 5, 4], [2], [4], [2, 1, 0, 1, 2], [4, 5]];
async function walk() {
  if (ball.busy || !ball.ready || !ball.seen || !motionOn || document.hidden) return;
  ball.busy = true;
  let from = home;
  for (const i of ROUTES[(Math.random() * ROUTES.length) | 0]) {
    await hop(from, spot(i));
    await pause(40 + Math.random() * 160);
    from = spot(i);
  }
  await hop(from, home);
  ball.busy = false;
  idleBall();
}
function idleBall() {
  clearTimeout(ball.timer);
  if (ball.seen && motionOn) ball.timer = setTimeout(walk, 2400 + Math.random() * 3000);
}
new IntersectionObserver(([entry]) => { ball.seen = entry.isIntersecting; idleBall(); }, { threshold: .5 }).observe(heroName);
document.addEventListener('visibilitychange', idleBall);

// The small name in the bar has the same pink dot.
function dotMark() {
  const mark = $('.bar-mark');
  const m = ink('i', getComputedStyle(mark).fontWeight);
  if (!m) return;
  mark.innerHTML = 'akh<span class="bar-i">ı<i class="bar-base"></i><i class="bar-dot"></i></span>ro';
  const size = parseFloat(getComputedStyle(mark).fontSize), holder = $('.bar-i', mark);
  const baseline = $('.bar-base', mark).getBoundingClientRect().top - holder.getBoundingClientRect().top;
  const dot = $('.bar-dot', mark), d = Math.round(m.dot.w * size * 2) / 2;
  dot.style.width = dot.style.height = d + 'px';
  dot.style.left = (m.dot.cx * size - d / 2).toFixed(2) + 'px';
  dot.style.top = (baseline - m.dot.cy * size - d / 2).toFixed(2) + 'px';
}

// The name runs from edge to edge, but never pushes past the first screen.
function fitName() {
  const hero = $('.hero');
  const cs = getComputedStyle(hero);
  const room = hero.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  heroName.style.setProperty('--fit', '100px');
  // The letters overlap a little (a negative margin stands in for tracking), so each box still holds its whole glyph.
  const natural = $$('.key').reduce((s, k) => s + k.getBoundingClientRect().width + parseFloat(getComputedStyle(k).marginRight), 0);
  const byWidth = 100 * room / Math.max(1, natural) * .985;
  const used = parseFloat(cs.paddingTop) + $('.hero-head').offsetHeight + $('.hero-foot').offsetHeight + 28;
  const screen = innerHeight - $('.bar').offsetHeight - (innerWidth <= 900 ? 46 : 0);
  const byHeight = (screen - used) / .8;
  heroName.style.setProperty('--fit', Math.max(byWidth * .55, Math.min(byWidth, byHeight)).toFixed(2) + 'px');
  measureStair();
}
document.fonts.ready.then(() => {
  const weight = getComputedStyle(heroName).fontWeight;
  ball.dot = ink('i', weight)?.dot;
  ball.tops = letters.map(letter => ink(letter.ch, weight));
  ball.ready = !!ball.dot && ball.tops.every(Boolean);
  ball.rest = ball.ready ? home : null;
  // No measurable glyph (canvas blocked, face missing): the i gets its ordinary dot back.
  if (!ball.ready) letters[3].inner.firstChild.nodeValue = 'i';
  fitName();
  dotMark();
  root.classList.toggle('has-ball', ball.ready);
  idleBall();
});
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
const clockDigits = $$('.status-d');
function tickClock() {
  const { h, m } = partsOf(moscow());
  [...h + m].forEach((digit, i) => { clockDigits[i].textContent = digit; });
  $('.bar-clock').textContent = `${h}:${m}`;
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
// The hover of the site: a title is typed again out of random glyphs. Each glyph sits in a box
// as wide as the letter it replaces, so nothing around it moves. Pink while random, ink when settled.
const typing = new WeakSet();
const measure = document.createRange();
function retype(node) {
  const source = node?.firstChild;
  if (!motionOn || !source || typing.has(node) || node.childNodes.length !== 1 || source.nodeType !== 3) return;
  const text = source.data;
  if (!text.trim() || [...text].length !== text.length) return;
  const live = [];
  const out = document.createDocumentFragment();
  let word = null;
  [...text].forEach((ch, i) => {
    if (ch === ' ') { out.append(' '); word = null; return; }
    measure.setStart(source, i); measure.setEnd(source, i + 1);
    const cell = document.createElement('span');
    cell.className = 'sc';
    cell.style.width = measure.getBoundingClientRect().width.toFixed(2) + 'px';
    cell.textContent = ch;
    if (!word) { word = document.createElement('span'); word.style.whiteSpace = 'nowrap'; out.append(word); }
    word.append(cell);
    live.push([cell, ch]);
  });
  typing.add(node);
  node.replaceChildren(out);
  const start = performance.now(), duration = Math.min(640, 280 + live.length * 16);
  let shuffled = -100;
  const step = now => {
    const p = Math.min(1, (now - start) / duration);
    const settled = Math.floor(p * p * (3 - 2 * p) * live.length + .001);
    const shuffle = now - shuffled > 42;
    if (shuffle) shuffled = now;
    live.forEach(([cell, ch], i) => {
      if (i < settled) { if (cell.classList.contains('on')) { cell.classList.remove('on'); cell.textContent = ch; } }
      else if (shuffle) { cell.classList.add('on'); cell.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0]; }
    });
    if (p < 1 && node.isConnected) requestAnimationFrame(step);
    else { if (node.isConnected) node.textContent = text; typing.delete(node); }
  };
  requestAnimationFrame(step);
}
const retypeTarget = host => host.matches('.row-link') ? $('.row-name', host) : host.matches('.tile') ? $('.tile-name', host)
  : host.matches('.link') ? $('.link-name', host) : host.matches('.case-next') ? $('.case-next-title', host) : $('span', host);
const retypeHosts = '[data-scramble], .row-link, .tile, .link, .case-next';
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const host = e.target.closest?.(retypeHosts);
  if (!host || host.contains(e.relatedTarget)) return;
  retype(retypeTarget(host));
});
// Phone: there is no hover, so a title is typed again when it crosses the middle of the screen.
const midline = new IntersectionObserver(entries => {
  if (finePointer.matches) return;
  for (const entry of entries) {
    entry.target.classList.toggle('is-lit', entry.isIntersecting);
    if (entry.isIntersecting) retype(retypeTarget(entry.target.matches('.row') ? $('.row-link', entry.target) : entry.target));
  }
}, { rootMargin: '-46% 0px -46% 0px' });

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

/* ---------- A-side index ---------- */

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
    li._title = $('.row-title', li);
    return li;
  }));
  for (const b of $$('[data-filter]')) {
    const n = b.dataset.filter === 'all' ? aSide.length : aSide.filter(w => w.tags.includes(b.dataset.filter)).length;
    $('sup', b).textContent = n;
  }
  applyFilter(currentFilter, false);
  for (const row of $$('.row', indexList)) midline.observe(row);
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

// The list answers the cursor like a staircase laid on its side: the row under it steps out to the right,
// its neighbours follow by less, and the step rolls from row to row as the cursor travels down.
const shelf = { y: 0, on: false, frame: 0, last: 0 };
function stepShelf(now) {
  shelf.frame = 0;
  const k = 1 - Math.pow(.84, Math.min(50, now - shelf.last || 16) / 16.67);
  shelf.last = now;
  const reach = Math.min(90, innerWidth * (finePointer.matches ? .05 : .07));
  let moving = false;
  for (const row of indexList.children) {
    if (row.hidden) continue;
    const box = row.getBoundingClientRect();
    const d = (shelf.y - box.top - box.height / 2) / (box.height * 1.3);
    const target = shelf.on && motionOn ? reach * Math.exp(-d * d) : 0;
    const x = row._x || 0;
    const next = Math.abs(target - x) < .06 ? target : x + (target - x) * k;
    if (next !== target) moving = true;
    if (next !== x) { row._x = next; row._title.style.transform = next ? `translate3d(${next.toFixed(2)}px, 0, 0)` : ''; }
  }
  if (moving) shelf.frame = requestAnimationFrame(stepShelf);
}
function aimShelf(y, on = true) {
  shelf.y = y; shelf.on = on;
  if (!shelf.frame) { shelf.last = performance.now(); shelf.frame = requestAnimationFrame(stepShelf); }
}
indexList.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aimShelf(e.clientY); }, { passive: true });
indexList.addEventListener('pointerleave', () => aimShelf(0, false));

/* ---------- about: numbers from the work list, services ---------- */

const bSide = works.filter(w => w.side === 'b');
const factValue = key => key === 'a' ? aSide.length : key === 'b' ? bSide.length : key === 'p' ? products.length : key;
// Numerals stand in equal cells, so a count-up never shifts its neighbours.
function setDigits(node, value) {
  node.replaceChildren(...String(value).padStart(2, '0').split('').map(digit => {
    const cell = document.createElement('i');
    cell.textContent = digit;
    return cell;
  }));
  node.setAttribute('aria-label', String(value));
}
function renderFacts() {
  $('.facts').replaceChildren(...t('facts').map(([label, key]) => {
    const li = document.createElement('li');
    li.className = 'fact';
    const b = document.createElement('b');
    setDigits(b, factValue(key));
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
      setDigits(b, Math.round(end * (1 - (1 - p) ** 3)));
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
    const label = document.createElement('span');
    label.textContent = name;
    li.append(n, label);
    return li;
  }));
}

/* ---------- B-side collage ---------- */

$('.bside-count').textContent = String(bSide.length).padStart(2, '0');

function renderCollage() {
  const order = ['cover-music', 'qquali', 'podshar', 'field-notes'];
  const tiles = order.map(id => bSide.find(w => w.id === id)).filter(Boolean).map((work, i) => {
    const a = document.createElement('a');
    a.className = `tile tile-${work.id}`;
    a.href = '#' + work.id;
    a.dataset.case = work.id;
    // Full-size files: the three covers side by side, one large still for the rest.
    const pics = work.id === 'cover-music' ? work.media.images.map(image => image.src) : [work.poster];
    const sizes = work.id === 'cover-music' ? '(max-width: 900px) 40vw, 26vw' : '(max-width: 900px) 92vw, 56vw';
    const media = document.createElement('span');
    media.className = 'tile-media';
    for (const [small, large] of pics) {
      const img = document.createElement('img');
      // the proportions are known from the data, so the sheet takes its place before the file arrives
      const known = work.media.images?.find(image => image.src[0] === small);
      const [rw, rh] = known ? [known.w, known.h] : (work.media.ratio || '').split('/').map(Number);
      if (rw && rh) { img.width = rw * 400; img.height = rh * 400; }
      img.src = small;
      img.srcset = `${small} 720w, ${large} ${large.match(/-(\d+)\.webp$/)?.[1] || 1280}w`;
      img.sizes = sizes;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      media.append(img);
    }
    a.append(media);
    a.insertAdjacentHTML('beforeend', `<span class="tile-cap"><i class="ring" aria-hidden="true">${i + 1}</i><span class="tile-name"></span><span class="tile-kind mono"></span></span><span class="tile-text"></span>`);
    midline.observe(a);
    return a;
  });
  $('.collage').replaceChildren(...tiles);
  updateCollageText();
}

function updateCollageText() {
  for (const tile of $$('.tile[data-case]')) {
    const work = works.find(w => w.id === tile.dataset.case);
    $('.tile-name', tile).textContent = work.title[lang];
    $('.tile-kind', tile).textContent = `${work.kind[lang]} · ${work.format}`;
    $('.tile-text', tile).textContent = work.text[lang];
  }
}

/* ---------- slub: a sketch that plays the plugin's mechanic ---------- */

const toy = $('.slub-toy');
const toyState = { visible: false, touched: -1e5, timer: 0 };
(function buildToy() {
  let seed = 41;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [pool, count, label] of [['loops', 8, 'loop'], ['shots', 12, 'shot']]) {
    const list = $(`[data-pool="${pool}"] ul`, toy);
    for (let i = 1; i <= count; i++) {
      const li = document.createElement('li');
      const top = [], bottom = [];
      for (let x = 0; x <= 12; x++) {
        const a = (pool === 'shots' ? Math.exp(-x / 3.2) : .45 + .55 * Math.abs(Math.sin(x * (.8 + i * .13)))) * (18 + rand() * 30);
        top.push(`${(x / 12 * 100).toFixed(0)}% ${(50 - a).toFixed(0)}%`);
        bottom.unshift(`${(x / 12 * 100).toFixed(0)}% ${(50 + a).toFixed(0)}%`);
      }
      li.innerHTML = `<span>${label} ${String(i).padStart(2, '0')}</span><i style="--wave: polygon(${[...top, ...bottom].join(', ')})"></i>`;
      list.append(li);
    }
  }
  const names = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  for (let i = 0; i < 14; i++) {
    const key = document.createElement('button');
    key.type = 'button';
    key.tabIndex = -1;
    key.dataset.note = names[i % 7] + (3 + Math.floor(i / 7));
    $('.slub-keys', toy).append(key);
  }
})();
// A note picks a pool with equal chance, then a random sample in it. That is the whole trick.
function playToy(key, byHand) {
  const pool = Math.random() < .5 ? 'loops' : 'shots';
  const rows = $$(`[data-pool="${pool}"] li`, toy).filter(li => li.offsetParent);
  const row = rows[(Math.random() * rows.length) | 0];
  for (const node of [key, row]) {
    node.classList.add(node === key ? 'is-down' : 'is-hit');
    clearTimeout(node._t);
    node._t = setTimeout(() => node.classList.remove('is-down', 'is-hit'), 130);
  }
  $('.slub-read', toy).textContent = `${key.dataset.note} → ${$('span', row).textContent}`;
  if (byHand) { toyState.touched = performance.now(); cue(); }
}
$('.slub-keys', toy).addEventListener('pointerover', e => {
  const key = e.target.closest('button');
  if (key && e.pointerType === 'mouse') playToy(key, true);
});
$('.slub-keys', toy).addEventListener('pointerdown', e => {
  const key = e.target.closest('button');
  if (key) playToy(key, true);
});
// Left alone, it plays itself slowly.
function idleToy() {
  clearTimeout(toyState.timer);
  if (!toyState.visible || !motionOn || document.hidden) return;
  toyState.timer = setTimeout(() => {
    if (performance.now() - toyState.touched > 2600) {
      const all = $$('.slub-keys button', toy);
      playToy(all[(Math.random() * all.length) | 0], false);
    }
    idleToy();
  }, 380 + Math.random() * 520);
}
new IntersectionObserver(([entry]) => { toyState.visible = entry.isIntersecting; idleToy(); }, { threshold: .3 }).observe(toy);
document.addEventListener('visibilitychange', idleToy);
document.addEventListener('motionchange', idleToy);

/* ---------- contact links ---------- */

function renderLinks() {
  $('.links').replaceChildren(...links.map((link, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<a class="link${i ? '' : ' is-main'}" href="${link.href}" target="_blank" rel="noopener">
      <i class="link-num">${String(i + 1).padStart(2, '0')}</i><span class="link-name">${link.name}</span>
      <span class="link-what"><span></span><b>${link.handle}</b></span>
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32 32 8M12 8h20v20" fill="none" stroke="currentColor" stroke-width="3.4"/></svg></a>`;
    $('.link-what span', li).textContent = link.what[lang];
    midline.observe($('.link', li));
    return li;
  }));
}

/* ---------- the record is turned over between the two sides ---------- */

const flip = $('.flip');
function plural(n, forms) {
  if (forms.length < 3) return forms[n === 1 ? 0 : 1];
  const d = n % 10, h = n % 100;
  return forms[d === 1 && h !== 11 ? 0 : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 1 : 2];
}
function flipCounts() {
  $('.flip-na').textContent = `${aSide.length} ${plural(aSide.length, t('flip.count'))}`;
  $('.flip-nb').textContent = `${bSide.length} ${plural(bSide.length, t('flip.count'))}`;
}

/* ---------- the interlude: how long the page has been open; the last word grows in ---------- */

const openedAt = performance.now();
const openClock = $('.interlude-clock');
function tickOpen() {
  const s = Math.floor((performance.now() - openedAt) / 1000);
  openClock.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
tickOpen();
setInterval(tickOpen, 1000);
new IntersectionObserver(([entry]) => { if (entry.isIntersecting) $('.interlude').classList.add('is-grown'); }, { threshold: .35 }).observe($('.interlude'));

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
  const product = e.target.closest('.slub-link');
  if (product) {
    // Leave for the product page: the pink of the block slides up over the screen and carries the name across.
    // The query only keeps a stale copy of the page from being served; the page drops it on arrival.
    e.preventDefault();
    cue(true);
    wipeTo('./products/slub/?v=32', { colour: '#ff005e', ink: '#000', label: 'slub', dir: 1, motion: motionOn });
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
const aliases = { music: 'work', products: 'slub-block', index: 'top', colour: 'colour-of-mind' };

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
renderLinks();
applyLanguage();
flipCounts();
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
  links.forEach((link, i) => { $$('.link-what span')[i].textContent = link.what[lang]; });
  flipCounts();
  tickClock();
  sheet.rerender();
  requestAnimationFrame(fitName);
});

if (TRAIL) { $('.trail').hidden = false; atmosphere(motion); }
cursor(motion, { ink: '.link, .bar-nav a[aria-current], .mark, .beat-cell.is-hit, .beat-sound[aria-pressed="true"], .filters button:not([aria-pressed="true"]), .clip-buttons button:not([aria-pressed="true"])' });
beat($('.beat'), { motionOn: motion, context, label: t });
const cell = (lo, hi, div) => w => Math.max(lo, Math.min(hi, w / div));
// ASCII grows along the edges of the black interlude and out of the end of its last word.
// The mould gathers in two opposite corners, so the type keeps the diagonal between them.
growth($('.interlude'), {
  motionOn: motion, bleed: () => Math.min(130, Math.round(innerHeight * .13)), depth: innerWidth < 700 ? 120 : 170, vines: innerWidth < 700 ? 2 : 3, seed: 3, alive: true,
  shape: (side, at) => { const u = side === 'top' ? at : 1 - at; return .08 + .92 * Math.min(1, Math.max(0, (u - .46) / .26)); }
});
// A line of ASCII rolls through the B-side collage, sheet by sheet.
thread($('.bside'), { motionOn: motion, stops: () => $$('.collage .tile-media'), clear: '.bside-head p, .bside-head .pill, .tile-name, .tile-kind, .tile-text' });
// On the Slub block the ASCII lies in drifts on the top edge, drips, stumbles over the type and piles up below.
drip($('.slub'), { motionOn: motion, solid: '.slub-top p, .slub-mark a, .slub-text', boxes: '.slub-toy, .slub-go' });
asciiPiece($('.contact-flower canvas'), bloom(), { motionOn: motion, palette: glowPalette(), size: cell(7, 11, 80) });
onScroll();

if (aliases[location.hash.slice(1)]) history.replaceState(null, '', '#' + aliases[location.hash.slice(1)]);

history.scrollRestoration = 'manual';
// Back from the Slub page: the panel that covered it slides away over the place we left from.
const arrived = wipeIn({ motion: motionOn });
// Pictures above the target may still be taking their place: keep the target in view until the reader moves.
function hold(target) {
  const jump = () => target.scrollIntoView();
  const watch = new ResizeObserver(jump);
  const stop = () => { watch.disconnect(); for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) removeEventListener(type, stop); };
  watch.observe($('#main'));
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, stop, { passive: true, once: true });
  setTimeout(stop, 2500);
  requestAnimationFrame(jump);
}
addEventListener('pageshow', e => { if (e.persisted) pixels.cancel(); });
if (location.hash && sheet.has(location.hash.slice(1))) openCase(location.hash.slice(1), null, false);
else if (location.hash === '#slub') location.replace('./products/slub/');
else if (location.hash && document.getElementById(location.hash.slice(1))) hold(document.getElementById(location.hash.slice(1)));

// First load: the sheet assembles out of square cells, once per session.
if (motionOn && !arrived && !location.hash && !stored('session', 'folio-entered')) {
  stored('session', 'folio-entered', 'yes');
  root.classList.add('entering');
  document.fonts.ready.then(() => {
    root.classList.remove('entering');
    pixels.reveal({ duration: 760 });
    root.classList.add('entered');
    // the dot arrives last: it drops onto the i once the letters are standing
    if (!ball.ready) return;
    const above = () => ({ x: home().x, y: home().y - stair.size * 1.25 });
    ball.busy = true;
    ball.rest = null;
    placeBall(above());
    setTimeout(async () => {
      root.classList.add('ball-in');
      await hop(above, home, { lift: 0, time: 430, ease: u => u * u });
      await hop(home, home, { lift: stair.size * .07, time: 300 });
      ball.busy = false;
      idleBall();
    }, 1150);
  });
}
