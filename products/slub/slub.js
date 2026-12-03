// slub page: the name at the bottom of the first screen, the re-type on hover,
// the note demo in the window sketch, the bar's progress and a drawn tape.

const root = document.documentElement;
const motionOn = () => root.dataset.motion !== 'off';
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const GLYPHS = '/\\_-+=<>01#*:;[]';
const pick = list => list[Math.floor(Math.random() * list.length)];

// ── re-type: random glyphs in the accent colour settle into the word. Every character sits in a
//    cell of its own measured width, so the line never moves.
function cells(el) {
  if (el._cells) return el._cells;
  const text = el.textContent;
  const size = parseFloat(getComputedStyle(el).fontSize) || 16;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const spans = [...text].map(char => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = char;
    shown.append(s);
    return s;
  });
  const read = document.createElement('span');
  read.className = 'vh';
  read.textContent = text;
  el.replaceChildren(shown, read);
  spans.forEach(s => { s.style.width = (s.getBoundingClientRect().width / size).toFixed(4) + 'em'; });
  return (el._cells = { spans, chars: [...text] });
}

function retype(el, duration = 380) {
  if (!el || el.offsetParent === null) return;
  const { spans, chars } = cells(el);
  cancelAnimationFrame(el._raf);
  const settle = (s, i) => { s.textContent = chars[i]; s.classList.remove('is-rnd'); };
  if (!motionOn()) { spans.forEach(settle); return; }
  const start = performance.now();
  let last = 0;
  const frame = now => {
    const t = now - start;
    const tick = now - last > 42;
    if (tick) last = now;
    let open = false;
    spans.forEach((s, i) => {
      const at = 90 + (duration - 90) * (i / Math.max(1, spans.length - 1));
      if (t >= at || chars[i] === ' ') return settle(s, i);
      open = true;
      if (tick) { s.textContent = pick(GLYPHS); s.classList.add('is-rnd'); }
    });
    if (open) el._raf = requestAnimationFrame(frame);
  };
  el._raf = requestAnimationFrame(frame);
}

// ── the name: four letters that run along the bottom of the first screen, sized to their column.
//    They climb toward the cursor like the name on the main page, re-type on hover in their own colour,
//    and one of them, picked at random, jumps with every note played in the window.
const heroName = document.querySelector('.hero-name');
const letters = [...'slub'].map((ch, i) => {
  const key = document.createElement('span');
  key.className = 'key';
  const inner = document.createElement('span');
  inner.className = 'key-in';
  inner.textContent = ch;
  inner.style.setProperty('--i', i);
  key.append(inner);
  heroName.firstElementChild.append(key);
  return { el: key, inner, ch, y: 0, cx: 0, cy: 0 };
});
const stair = { x: 0, y: 0, on: false, frame: 0, h: 100, last: 0 };

function measureName() {
  stair.h = parseFloat(getComputedStyle(heroName).fontSize) * .74;
  for (const letter of letters) {
    const box = letter.el.getBoundingClientRect();
    letter.cx = box.left + box.width / 2 + scrollX;
    letter.cy = box.top + box.height / 2 + scrollY - letter.y;
  }
}
function fitName() {
  const hero = heroName.parentElement;
  const wide = matchMedia('(min-width: 900px)').matches;
  for (const letter of letters) letter.inner.style.width = '';
  heroName.style.setProperty('--fit', '100px');
  const natural = letters.at(-1).el.getBoundingClientRect().right - letters[0].el.getBoundingClientRect().left;
  const byWidth = 100 * heroName.clientWidth / Math.max(1, natural) * .985;
  let size = byWidth;
  if (wide && innerWidth / innerHeight > 1.25) {
    // On a desktop screen the name never pushes the first screen past the fold.
    const used = parseFloat(getComputedStyle(hero).paddingTop) + hero.querySelector('.hero-copy').offsetHeight + hero.querySelector('.hero-foot').offsetHeight;
    const byHeight = (innerHeight - document.querySelector('.bar').offsetHeight - used) / .89;
    size = Math.max(byWidth * .5, Math.min(byWidth, byHeight));
  }
  heroName.style.setProperty('--fit', size.toFixed(2) + 'px');
  // Each letter keeps its own width, so a random glyph standing in for it moves nothing.
  for (const letter of letters) letter.inner.style.width = (letter.inner.getBoundingClientRect().width / size).toFixed(4) + 'em';
  measureName();
}
function stepStair(now) {
  stair.frame = 0;
  const k = 1 - Math.pow(.88, Math.min(50, now - stair.last || 16) / 16.67);
  stair.last = now;
  let moving = false;
  for (const letter of letters) {
    const dx = (stair.x - letter.cx) / (stair.h * .7), dy = (stair.y - letter.cy) / (stair.h * 1.1);
    const target = stair.on && motionOn() ? -Math.exp(-(dx * dx + dy * dy)) * stair.h * .12 : 0;
    letter.y += (target - letter.y) * k;
    if (Math.abs(target - letter.y) < .04) letter.y = target; else moving = true;
    letter.el.style.transform = `translate3d(0, ${letter.y.toFixed(2)}px, 0)`;
  }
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
heroName.addEventListener('touchstart', e => aimStair(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
heroName.addEventListener('touchmove', e => aimStair(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
for (const type of ['touchend', 'touchcancel']) heroName.addEventListener(type, () => aimStair(0, -1e5, false), { passive: true });

let lastHop = -1;
function hop() {
  if (!motionOn()) return;
  let n = Math.floor(Math.random() * letters.length);
  if (n === lastHop) n = (n + 1) % letters.length;
  lastHop = n;
  letters[n].inner.animate(
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-9%)', offset: .28, easing: 'cubic-bezier(.3, 0, .7, 1)' }, { transform: 'translateY(0)' }],
    { duration: 460, easing: 'cubic-bezier(.2, .72, .2, 1)' });
}
// Hover: the name is typed again out of random glyphs, in its own colour. Narrow letters get narrow glyphs.
const WIDE = '#%&0123456789', NARROW = '|!1/';
let nameTyping = 0;
function retypeName() {
  if (!motionOn() || nameTyping) return;
  const start = performance.now(), duration = 420;
  let last = 0;
  const frame = now => {
    const p = Math.min(1, (now - start) / duration);
    const settled = Math.floor(p * p * (3 - 2 * p) * letters.length + .001);
    const tick = now - last > 46;
    if (tick) last = now;
    letters.forEach((letter, i) => {
      if (i < settled) letter.inner.textContent = letter.ch;
      else if (tick) letter.inner.textContent = pick(parseFloat(letter.inner.style.width) < .36 ? NARROW : WIDE);
    });
    nameTyping = p < 1 ? requestAnimationFrame(frame) : 0;
  };
  nameTyping = requestAnimationFrame(frame);
}
heroName.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && fine.matches) retypeName(); });
document.fonts.ready.then(fitName);
new ResizeObserver(fitName).observe(heroName.parentElement);
document.addEventListener('folio:lang', () => requestAnimationFrame(fitName));
fitName();

document.fonts.ready.then(() => {
  // links re-type under a mouse; the control names re-type once as they come into view
  for (const host of document.querySelectorAll('a, .ctl li')) {
    if (!host.querySelector('[data-scramble]')) continue;
    host.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && fine.matches) for (const el of host.querySelectorAll('[data-scramble]')) retype(el);
    });
  }
  const seen = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      seen.unobserve(entry.target);
      for (const el of entry.target.querySelectorAll('[data-scramble]')) retype(el, 460);
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  for (const row of document.querySelectorAll('.ctl li')) seen.observe(row);
});

// ── the note demo: a note comes, a coin picks the pool, the pool picks a sample, one voice starts
const demo = document.querySelector('[data-demo]');
if (demo) {
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const hint = demo.querySelector('[data-hint]');
  const keys = [...demo.querySelectorAll('[data-key]')];
  const pools = [...demo.querySelectorAll('.pool')].map(pool => ({
    name: pool.dataset.pool === 'loops' ? 'loops' : 'one-shots',
    loops: pool.dataset.pool === 'loops',
    rows: [...pool.querySelectorAll('.row')]
  }));
  const live = row => row.querySelector('.sw').getAttribute('aria-checked') === 'true';
  let touched = 0, stepping = 0, hitRow = null;

  for (const pool of pools) for (const row of pool.rows) {
    const sw = row.querySelector('.sw');
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      row.classList.toggle('is-off', !on);
      if (!on) row.classList.remove('is-hit');
      touched = performance.now();
    });
  }

  function clear() {
    clearInterval(stepping);
    if (!hitRow) return;
    hitRow.classList.remove('is-hit');
    for (const cell of hitRow.querySelectorAll('.sl i')) cell.classList.remove('on');
    hitRow = null;
  }

  const ticks = ['.t1', '.t2', '.t3'].map(sel => demo.querySelector(sel));
  function light() {
    ticks.forEach((tick, i) => {
      clearTimeout(tick._on); clearTimeout(tick._off);
      tick.classList.remove('is-on');
      tick._on = setTimeout(() => tick.classList.add('is-on'), i * 110);
      tick._off = setTimeout(() => tick.classList.remove('is-on'), i * 110 + 150);
    });
  }

  function note(n) {
    const key = keys[n];
    key.classList.add('is-down');
    setTimeout(() => key.classList.remove('is-down'), 170);
    clear();
    hop();
    if (motionOn()) light();
    const open = pools.filter(pool => pool.rows.some(live));
    if (!open.length) { hint.textContent = `${NOTES[n]} → both pools are off: silence`; hint.classList.add('is-live'); return; }
    const pool = pick(open);
    const row = pick(pool.rows.filter(live));
    const name = row.querySelector('.nm');
    hitRow = row;
    row.classList.add('is-hit');
    retype(name, 300);
    const file = cells(name).chars.join('');
    if (pool.loops) {
      const slices = [...row.querySelectorAll('.sl i')];
      let i = 0;
      const step = () => {
        slices.forEach((cell, k) => cell.classList.toggle('on', k === i % slices.length));
        hint.textContent = `${NOTES[n]} → loops → ${file} · slice ${i % slices.length + 1}`;
        i++;
      };
      step();
      if (motionOn()) stepping = setInterval(() => { if (i >= 4) clearInterval(stepping); else step(); }, 210);
    } else {
      hint.textContent = `${NOTES[n]} → one-shots → ${file} · root ${row.dataset.root} → plays ${NOTES[n]}`;
    }
    hint.classList.add('is-live');
  }

  for (const key of keys) key.addEventListener('pointerdown', e => {
    e.preventDefault();
    touched = performance.now();
    note(+key.dataset.key);
  });
  for (const key of keys) key.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    touched = performance.now();
    note(+key.dataset.key);
  });
  // the usual typing keyboard of a DAW: A W S E D F T G Y H U J
  const typing = 'awsedftgyhuj';
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    const n = typing.indexOf(e.key.toLowerCase());
    if (n < 0) return;
    touched = performance.now();
    note(n);
  });

  // left alone and in view, it plays a note now and then by itself
  let inView = false, timer = 0;
  const idle = () => {
    clearInterval(timer);
    if (!inView || !motionOn() || document.hidden) return;
    timer = setInterval(() => { if (performance.now() - touched > 4200) note(Math.floor(Math.random() * 12)); }, 1250);
  };
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; idle(); }, { threshold: .35 }).observe(demo);
  document.addEventListener('visibilitychange', idle);
  if (!motionOn()) document.fonts.ready.then(() => note(7));
}

// ── the bar: where you are (the pink tag) and how far (the hairline with a travelling number)
const links = [...document.querySelectorAll('.bar-nav a')];
const chapters = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
const progressTag = document.querySelector('.bar-progress b');
let scrollFrame = 0;
function onScroll() {
  scrollFrame = 0;
  const reading = Math.min(1, Math.max(0, scrollY / Math.max(1, root.scrollHeight - innerHeight)));
  root.style.setProperty('--reading', reading.toFixed(4));
  progressTag.textContent = String(Math.round(reading * 100)).padStart(3, '0');
  let active = -1;
  chapters.forEach((c, i) => { if (c && c.getBoundingClientRect().top < innerHeight * .45) active = i; });
  links.forEach((a, i) => i === active ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', () => { scrollFrame ||= requestAnimationFrame(onScroll); }, { passive: true });
addEventListener('resize', () => { scrollFrame ||= requestAnimationFrame(onScroll); });
onScroll();

// ── a drawn detail: an empty tape cut into slices
const seeded = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const wave = document.querySelector('[data-wave]');
if (wave) {
  const rand = seeded(19);
  const count = 128;
  for (let i = 0; i < count; i++) {
    const bar = document.createElement('i');
    if (i && i % (count / 8) === 0) bar.className = 'cut';
    else {
      const beat = (i % (count / 8)) / (count / 8);
      bar.style.setProperty('--h', Math.max(2, Math.round((1 - beat) ** 1.6 * (30 + rand() * 62))) + '%');
    }
    wave.append(bar);
  }
}
