import { attachCases } from './cases.js?v=3';

const root = document.documentElement;
const toggle = document.querySelector('.motion-toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.querySelector('.trail');
const context = canvas.getContext('2d');
const baseWeight = 600;
const grid = 8;
const lifetime = 830;
const cells = new Map();
const letters = [...document.querySelectorAll('[data-morph]')].flatMap(word => {
  word.classList.add('word');
  const glyphs = [...word.textContent].map(character => {
    const node = document.createElement('span');
    node.className = 'glyph';
    node.textContent = node.dataset.letter = character;
    node.setAttribute('aria-hidden', 'true');
    return { node, x: 0, y: 0, height: 0, amount: 0, lastWeight: baseWeight, lastSlant: 0 };
  });
  word.replaceChildren(...glyphs.map(({ node }) => node));
  return glyphs;
});

let running;
let pointer, previousPoint, previousBounds;
let frame = 0;
let lastFrame = 0;
let measure = true;

function resize() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (context) context.font = '8px Departure, monospace';
  measure = true;
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function draw(now) {
  frame = 0;
  const smoothing = 1 - Math.exp(-Math.min(40, now - lastFrame || 17) / 105);
  lastFrame = now;
  if (pointer?.expires < now) pointer = undefined;

  let moving = false;
  if (pointer && measure) {
    for (const letter of letters) {
      const rect = letter.node.getBoundingClientRect();
      letter.x = rect.x + rect.width / 2;
      letter.y = rect.y + rect.height / 2;
      letter.height = rect.height;
    }
    measure = false;
  }

  for (const letter of letters) {
    const radius = Math.max(105, Math.min(315, letter.height * 1.63));
    const distance = pointer ? Math.hypot(pointer.x - letter.x, (pointer.y - letter.y) * 1.18) : radius;
    const proximity = Math.max(0, 1 - distance / radius);
    const target = proximity ** 1.6;
    letter.amount = Math.abs(target - letter.amount) < .003 ? target :
      letter.amount + (target - letter.amount) * smoothing;
    const weight = baseWeight + Math.round(345 * letter.amount);
    const slant = -Math.round(150 * letter.amount) / 10;
    if (weight !== letter.lastWeight) letter.node.style.setProperty('--weight', weight);
    if (slant !== letter.lastSlant) letter.node.style.setProperty('--slant', slant);
    letter.lastWeight = weight;
    letter.lastSlant = slant;
    moving ||= letter.amount !== target;
  }

  paintTrail(now);
  if (running && (moving || cells.size || pointer?.expires)) requestDraw();
}

function paintTrail(now) {
  if (!context) return;
  if (previousBounds) context.clearRect(...previousBounds);
  let left = Infinity, top = Infinity, right = 0, bottom = 0;
  for (const [key, mark] of cells) {
    const strength = mark.force - (now - mark.born) / lifetime;
    if (strength <= 0) {
      cells.delete(key);
      continue;
    }
    context.globalAlpha = Math.min(.34, strength * .36);
    context.fillStyle = mark.accent && strength > .72 ? '#ff005e' : '#000000';
    context.fillText(strength > .7 ? 'o' : strength > .44 ? '>' : strength > .19 ? '-' : '.', mark.x, mark.y + 6);
    left = Math.min(left, mark.x);
    top = Math.min(top, mark.y);
    right = Math.max(right, mark.x + grid);
    bottom = Math.max(bottom, mark.y + grid);
  }
  previousBounds = cells.size ? [left, top - 3, right - left + 2, bottom - top + 3] : undefined;
}

function stamp(x, y, time, width) {
  const col = Math.round(x / grid);
  const row = Math.round(y / grid);
  for (let j = -2; j <= 2; j++) {
    for (let i = -2; i <= 2; i++) {
      const force = 1 - Math.hypot((col + i) * grid - x, (row + j) * grid - y) / width;
      if (force < .16) continue;
      const key = (row + j) * 4096 + col + i;
      const previous = cells.get(key);
      if (previous && previous.force - (time - previous.born) / lifetime > force) continue;
      if (!previous && cells.size >= 1100) cells.delete(cells.keys().next().value);
      cells.set(key, {
        x: (col + i) * grid, y: (row + j) * grid, born: time, force,
        accent: Math.abs(key) % 61 === 0
      });
    }
  }
}

function track(event) {
  if (!running || event.target.closest('header, .entry, video')) return;
  const touch = event.pointerType === 'touch';
  if (touch && event.type !== 'pointerdown') return;
  const time = performance.now();
  const { clientX: x, clientY: y } = event;
  pointer = { x, y, expires: touch ? time + 340 : undefined };
  if (touch || !previousPoint) {
    stamp(x, y, time, touch ? 24 : 27);
  } else {
    const dx = x - previousPoint.x, dy = y - previousPoint.y;
    const distance = Math.hypot(dx, dy);
    const steps = Math.min(30, Math.ceil(distance / 4));
    if (distance > 140) stamp(x, y, time, 27);
    else for (let i = 1; i <= steps; i++) {
      stamp(previousPoint.x + dx * i / steps, previousPoint.y + dy * i / steps, time, 27);
    }
  }
  previousPoint = { x, y };
  requestDraw();
}

function resetPointer() {
  pointer = previousPoint = undefined;
  if (running) requestDraw();
}

function setMotion(value) {
  running = value;
  root.dataset.motion = value ? 'on' : 'off';
  toggle.textContent = value ? 'Pause motion' : 'Play motion';
  updateScroll();
  document.dispatchEvent(new Event('motionchange'));
  if (value) return;

  cancelAnimationFrame(frame);
  frame = 0;
  cells.clear();
  resetPointer();
  paintTrail(performance.now());
  for (const letter of letters) {
    letter.amount = 0;
    letter.lastWeight = baseWeight;
    letter.lastSlant = 0;
    letter.node.style.removeProperty('--weight');
    letter.node.style.removeProperty('--slant');
  }
}

const work = document.querySelector('#work');
const splice = document.querySelector('.splice');
const intro = document.querySelector('.work-intro');
const readLine = document.querySelector('.reading-line');
const indexLink = document.querySelector('nav a[href="#index"]');
const workLink = document.querySelector('nav a[href="#work"]');
let scrollFrame = 0;
let onWork = false;
const limit = value => Math.max(0, Math.min(1, value));

function updateScroll() {
  scrollFrame = 0;
  const workTop = work.getBoundingClientRect().top;
  const isWork = workTop < innerHeight * .38;
  if (isWork !== onWork) {
    (isWork ? indexLink : workLink).removeAttribute('aria-current');
    (isWork ? workLink : indexLink).setAttribute('aria-current', 'location');
    onWork = isWork;
  }
  readLine.style.setProperty('--reading', limit(scrollY / Math.max(1, root.scrollHeight - innerHeight)));
  if (!running) return;
  const band = splice.getBoundingClientRect();
  const through = limit((innerHeight - band.top) / (innerHeight + band.height));
  splice.style.setProperty('--travel', (through - .5) * Math.min(290, innerWidth * .46) + 'px');
  const reveal = limit((innerHeight - workTop) / (innerHeight * .69));
  intro.style.setProperty('--shift', (1 - reveal) * 42 + 'px');
  intro.style.setProperty('--settle', (1 - reveal) * 72 + 'px');
  measure = true;
}

function jump(id, smooth) {
  const target = document.getElementById(id);
  if (!target) return;

  if (target instanceof HTMLDetailsElement) target.open = true;
  target.scrollIntoView({ behavior: smooth && running ? 'smooth' : 'instant' });
}

document.addEventListener('click', event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || anchor.classList.contains('skip') || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== anchor.hash) history.pushState(null, '', anchor.hash);
  jump(anchor.hash.slice(1), true);
});
window.addEventListener('hashchange', () => jump(location.hash.slice(1) || 'index', false));

function sessionValue(key, value) {
  try {
    if (value !== undefined) sessionStorage.setItem(key, value);
    return sessionStorage.getItem(key);
  } catch { return null; }
}

const preference = sessionValue('portfolio-motion');
setMotion(preference === null ? !reduced.matches : preference === 'on');
toggle.hidden = false;
toggle.addEventListener('click', () => {
  setMotion(!running);
  sessionValue('portfolio-motion', running ? 'on' : 'off');
});
reduced.addEventListener('change', () => setMotion(!reduced.matches));
resize();
document.fonts.ready.then(resize);
window.addEventListener('resize', () => { resize(); updateScroll(); });
document.addEventListener('pointermove', track, { passive: true });
document.addEventListener('pointerdown', track, { passive: true });
document.documentElement.addEventListener('pointerleave', event => {
  if (event.pointerType !== 'touch') resetPointer();
});
document.querySelector('header').addEventListener('pointerenter', resetPointer);
window.addEventListener('scroll', () => {
  resetPointer();
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}, { passive: true });

attachCases(() => running);
if (location.hash) requestAnimationFrame(() => jump(location.hash.slice(1), false));

if (running && !location.hash && !sessionValue('portfolio-entered')) {
  const entry = document.querySelector('.entry');
  entry.hidden = false;
  sessionValue('portfolio-entered', 'yes');
  const wait = time => new Promise(resolve => setTimeout(resolve, time));
  Promise.all([wait(460), Promise.race([document.fonts.ready, wait(850)])]).then(() => {
    if (!entry.hidden) entry.classList.add('leaving');
    setTimeout(() => { entry.hidden = true; }, 365);
  });
  document.addEventListener('keydown', () => { entry.hidden = true; }, { once: true });
}
