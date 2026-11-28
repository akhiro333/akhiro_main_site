const toggle = document.querySelector('.motion-toggle');
const canvas = document.querySelector('.trail');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const preferenceKey = 'portfolio-motion';
const baseWeight = 600;
const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
const glyphs = [...document.querySelectorAll('[data-morph]')].flatMap(word => {
  word.classList.add('word');
  const letters = [...word.textContent].map(letter => {
    const glyph = document.createElement('span');
    glyph.className = 'glyph';
    glyph.textContent = letter;
    glyph.dataset.letter = letter;
    return { glyph, x: 0, y: 0, weight: baseWeight };
  });
  word.replaceChildren(...letters.map(({ glyph }) => glyph));
  return letters;
});

let enabled = false;
let points = [];
let lastPoint;
let pointer;
let frame = 0;
let lastFrame = 0;
let ratio = 1;
let markIndex = 0;
const marks = '+.:/·+·:*·/-·';
const trailLife = 470;

function measureGlyphs() {
  for (const letter of glyphs) {
    const box = letter.glyph.getBoundingClientRect();
    letter.x = box.left + window.scrollX + box.width / 2;
    letter.y = box.top + window.scrollY + box.height / 2;
  }
}

function resize() {
  ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  measureGlyphs();
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function draw(now) {
  frame = 0;
  const blend = 1 - Math.exp(-Math.min(40, now - lastFrame || 16) / 95);
  lastFrame = now;
  if (pointer?.expires < now) pointer = undefined;
  const radius = Math.max(68, Math.min(132, innerWidth * .085));
  let changing = false;

  for (const letter of glyphs) {
    const distance = pointer ? Math.hypot(pointer.x - letter.x, pointer.y - letter.y) : radius;
    const proximity = Math.max(0, 1 - distance / radius);
    const target = Math.round(baseWeight - 290 * proximity ** 1.55);
    const next = Math.abs(target - letter.weight) < 1 ? target : letter.weight + (target - letter.weight) * blend;
    if (Math.round(next) !== Math.round(letter.weight)) {
      letter.glyph.style.setProperty('--weight', Math.round(next));
    }
    letter.weight = next;
    changing ||= next !== target;
  }

  if (points.length && ctx) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    points = points.filter(point => now - point.time < trailLife);
    ctx.font = '10px Departure, monospace';
    for (const point of points) {
      const age = Math.max(0, (now - point.time) / trailLife);
      ctx.globalAlpha = (1 - age) ** 2 * (point.accent ? .85 : .36);
      ctx.fillStyle = point.accent ? accent : ink;
      ctx.fillText(point.mark, point.x + 8, point.y + 12 + age * 4);
    }
  }

  if (enabled && (changing || points.length || pointer?.expires)) schedule();
}

function stamp(x, y, time) {
  if (points.length >= 24) points.shift();
  const i = markIndex++;
  points.push({ x, y, time, mark: marks[i % marks.length], accent: i % 11 === 0 });
}

function track(event) {
  if (!enabled || event.target.closest('header, .skip')) return;
  const touch = event.pointerType === 'touch';
  if (touch && event.type !== 'pointerdown') return;
  const time = performance.now();
  pointer = { x: event.pageX, y: event.pageY, expires: touch ? time + 340 : undefined };
  const x = event.clientX, y = event.clientY;

  if (touch || !lastPoint || Math.hypot(x - lastPoint.x, y - lastPoint.y) > 22) {
    if (touch) {
      stamp(x - 11, y - 9, time);
      stamp(x + 5, y + 3, time);
    } else {
      stamp(x, y, time);
    }
    lastPoint = { x, y };
  }
  schedule();
}

function resetPointer() {
  pointer = lastPoint = undefined;
  if (enabled) schedule();
}

function setMotion(value) {
  enabled = value;
  if (!enabled) document.documentElement.dataset.motion = 'off';
  else if (!document.documentElement.dataset.motion) document.documentElement.dataset.motion = 'on';
  else document.documentElement.dataset.motion = 'running';
  toggle.textContent = enabled ? 'Pause motion' : 'Play motion';
  if (enabled) return;
  cancelAnimationFrame(frame);
  frame = 0;
  points = [];
  resetPointer();
  for (const letter of glyphs) {
    letter.weight = baseWeight;
    letter.glyph.style.removeProperty('--weight');
  }
  ctx?.clearRect(0, 0, innerWidth, innerHeight);
}

function savedMotion() {
  try { return sessionStorage.getItem(preferenceKey); } catch { return null; }
}

const preference = savedMotion();
setMotion(preference === 'on' || (preference === null && !reduced.matches));
toggle.hidden = false;
toggle.addEventListener('click', () => {
  setMotion(!enabled);
  try { sessionStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch {}
});
reduced.addEventListener('change', () => setMotion(!reduced.matches));
resize();
document.fonts.ready.then(measureGlyphs);
document.querySelector('h1').parentElement.addEventListener('animationend', measureGlyphs, { once: true });
window.addEventListener('resize', resize);
document.addEventListener('pointermove', track, { passive: true });
document.addEventListener('pointerdown', track, { passive: true });
document.documentElement.addEventListener('pointerleave', event => {
  if (event.pointerType !== 'touch') resetPointer();
});
document.querySelector('.masthead').addEventListener('pointerenter', resetPointer);
window.addEventListener('scroll', resetPointer, { passive: true });

function openLinkedProject() {
  const project = document.getElementById(location.hash.slice(1));
  if (!(project instanceof HTMLDetailsElement)) return;
  project.open = true;
  requestAnimationFrame(() => project.scrollIntoView({ block: 'start' }));
}
openLinkedProject();
window.addEventListener('hashchange', openLinkedProject);

for (const project of document.querySelectorAll('details')) {
  project.addEventListener('toggle', () => {
    if (!project.open || !enabled || reduced.matches) return;
    project.lastElementChild.animate(
      [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }],
      { duration: 230, easing: 'ease-out' }
    );
  });
}
