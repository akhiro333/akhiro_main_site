// The cursor trail: a ribbon of mono glyphs ( − > o ) laid down on a page-anchored grid.
// The cursor does not draw it. A point on a spring chases the cursor and draws instead,
// so every turn comes out as a curve and a stop ends with a small follow-through.
// The ribbon swells in just behind the point, stays where it was laid and dries from the tail.

const GRID = { x: 9, y: 10, brush: 14 };
const GLYPHS = ['−', '>', 'o'];
const SPRING = { omega: 13.5, zeta: .58 };   // rad/s and damping ratio: slightly underdamped
const STEP = 4;                              // ms, fixed simulation step
const RISE = 85, HOLD = 240, FADE = 1150;    // ms: swell in, stay, dry out

const clamp = n => Math.min(1, Math.max(0, n));
const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (a, b, t) => a + (b - a) * t;

export function atmosphere(enabled) {
  const canvas = document.querySelector('.trail');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const main = document.querySelector('main') || document.body;
  const textSelector = 'h1, h2, h3, p, li, dt, dd, figcaption, .row-name, .row-kind, .link-name, .tile-cap';
  const range = document.createRange();
  const atlas = document.createElement('canvas');
  const brush = atlas.getContext('2d');
  const cells = new Map();
  let tile = 0, dark = false, bounds, lines = [], tones = [], dirty = true, frame = 0;
  let target, point, vel = { x: 0, y: 0 }, stamp, arc = 0, lastInput = -Infinity, clock = 0;

  // Three rows of glyphs: the theme ink, white (for black blocks) and black (for the pink block).
  function palette() {
    const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#000';
    dark = root.dataset.theme === 'dark';
    const dpi = Math.min(devicePixelRatio || 1, 2);
    tile = Math.ceil(GRID.brush * dpi);
    atlas.width = tile * GLYPHS.length;
    atlas.height = tile * 3;
    brush.textBaseline = 'middle';
    brush.textAlign = 'center';
    brush.font = `530 ${9 * dpi}px "Folio Mono", monospace`;
    [ink, '#fff', '#000'].forEach((colour, row) => {
      brush.fillStyle = colour;
      GLYPHS.forEach((glyph, i) => brush.fillText(glyph, (i + .5) * tile, (row + .5) * tile + (i === 0 ? .7 * dpi : 0)));
    });
    schedule();
  }

  function resize() {
    const dpi = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpi);
    canvas.height = Math.round(innerHeight * dpi);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    bounds = undefined;
    dirty = true;
    palette();
  }

  // Lines of text near the viewport (the ribbon thins out over them) and blocks with their own tone.
  function measure() {
    lines = [];
    tones = [];
    const sy = scrollY, sx = scrollX;
    for (const node of main.querySelectorAll('[data-trail]')) {
      const b = node.getBoundingClientRect();
      if (b.bottom < -200 || b.top > innerHeight + 200) continue;
      tones.push({ left: b.left + sx, right: b.right + sx, top: b.top + sy, bottom: b.bottom + sy, row: node.dataset.trail === 'white' ? 1 : 2 });
    }
    for (const node of main.querySelectorAll(textSelector)) {
      const b = node.getBoundingClientRect();
      if (!b.height || b.bottom < -60 || b.top > innerHeight + 60 || node.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
      if (node.querySelector('p, li, h1, h2, h3')) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width < 2 || r.height < 2) continue;
        lines.push({ left: r.left + sx, right: r.right + sx, top: r.top + sy + r.height * .14, bottom: r.bottom + sy - r.height * .12 });
      }
    }
    dirty = false;
  }

  function shade(x, y) {
    let lower = 0;
    for (const line of lines) {
      const dx = Math.max(0, line.left - x, x - line.right);
      const dy = Math.max(0, line.top - y, y - line.bottom);
      if (dx >= 40 || dy >= 40) continue;
      lower = Math.max(lower, 1 - smooth((Math.hypot(dx, dy) - 2) / 38));
      if (lower > .98) break;
    }
    return 1 - lower * .8;
  }

  function tone(x, y) {
    for (const z of tones) if (x >= z.left && x <= z.right && y >= z.top && y <= z.bottom) return z.row;
    return 0;
  }

  // One dab of the ribbon. Crossing an older stroke adds to it.
  function deposit(x, y, radius, strength, now) {
    const col = Math.round(x / GRID.x), row = Math.round(y / GRID.y);
    const reachX = Math.ceil(radius / GRID.x), reachY = Math.ceil(radius / GRID.y);
    for (let j = -reachY; j <= reachY; j++) for (let i = -reachX; i <= reachX; i++) {
      const cx = (col + i) * GRID.x, cy = (row + j) * GRID.y;
      const d = Math.hypot(cx - x, cy - y) / radius;
      if (d >= 1) continue;
      const key = (row + j) * 131072 + col + i;
      const grain = Math.sin(key * 12.9898) * 43758.5453;
      const noise = grain - Math.floor(grain);
      const energy = (1 - d * d) ** 1.4 * strength * (.82 + .3 * noise);
      if (energy < .1 + noise * .13) continue;
      const cell = cells.get(key);
      if (cell) {
        const left = envelope(cell, now);
        cell.peak = Math.min(1.25, Math.max(left, energy) + Math.min(left, energy) * .3);
        cell.at = now;
      } else cells.set(key, { x: cx, y: cy, peak: energy, at: now, e: 0, hold: HOLD * (.7 + .6 * noise), row: tone(cx, cy) });
    }
  }

  const envelope = (cell, now) => cell.peak * (1 - smooth((now - cell.at - cell.hold) / FADE));

  function simulate(now) {
    if (!target) return false;
    if (!point) { point = { ...target }; vel = { x: 0, y: 0 }; stamp = { ...target }; clock = now; }
    clock = Math.max(clock, now - 80);
    const dt = STEP / 1000, { omega, zeta } = SPRING;
    while (clock <= now) {
      vel.x += (omega * omega * (target.x - point.x) - 2 * zeta * omega * vel.x) * dt;
      vel.y += (omega * omega * (target.y - point.y) - 2 * zeta * omega * vel.y) * dt;
      point.x += vel.x * dt;
      point.y += vel.y * dt;
      const moved = Math.hypot(point.x - stamp.x, point.y - stamp.y);
      if (moved >= 2.6) {
        arc += moved;
        const fast = smooth((Math.hypot(vel.x, vel.y) - 220) / 1100);
        const radius = mix(27, 15, fast) * (1 + .11 * Math.sin(arc / 44));
        deposit(point.x, point.y, radius, mix(1, .8, fast), clock);
        stamp.x = point.x; stamp.y = point.y;
      }
      clock += STEP;
    }
    const resting = Math.hypot(target.x - point.x, target.y - point.y) < .4 && Math.hypot(vel.x, vel.y) < 4;
    if (resting && now - lastInput > 400) target = point = undefined;
    return !resting;
  }

  let previous = 0;
  function draw(now) {
    const dt = Math.min(64, now - previous || 16);
    previous = now;
    if (bounds) ctx.clearRect(...bounds);
    bounds = undefined;
    const rise = 1 - Math.exp(-dt / RISE), radius = GRID.brush / 2, sx = scrollX, sy = scrollY;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const [key, cell] of cells) {
      const goal = envelope(cell, now);
      if (goal <= 0 && now - cell.at > cell.hold) { cells.delete(key); continue; }
      cell.e += (goal - cell.e) * (goal > cell.e ? rise : 1);
      if (cell.e < .1) continue;
      const x = cell.x - sx, y = cell.y - sy;
      if (y < -radius || y > innerHeight + radius || x < -radius || x > innerWidth + radius) continue;
      const glyph = cell.e > .64 ? 2 : cell.e > .34 ? 1 : 0;
      const presence = smooth((cell.e - .1) / .7);
      const onInk = cell.row === 1 || (cell.row === 0 && dark);
      ctx.globalAlpha = smooth((cell.e - .09) / .12) * (onInk ? .34 + .5 * presence : .26 + .5 * presence) * shade(cell.x, cell.y);
      ctx.drawImage(atlas, glyph * tile, cell.row * tile, tile, tile, x - radius, y - radius, GRID.brush, GRID.brush);
      if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y;
    }
    ctx.globalAlpha = 1;
    if (x1 !== Infinity) bounds = [x1 - radius - 2, y1 - radius - 2, x2 - x1 + radius * 2 + 4, y2 - y1 + radius * 2 + 4];
  }

  function tick(now) {
    frame = 0;
    if (!enabled() || document.hidden) return;
    if (dirty) measure();
    const moving = simulate(now);
    draw(now);
    if (moving || cells.size) schedule();
  }

  function schedule() {
    if (!frame && enabled() && !document.hidden && (target || cells.size || bounds)) frame = requestAnimationFrame(tick);
  }

  function aim(x, y) {
    const now = performance.now();
    const next = { x: x + scrollX, y: y + scrollY };
    // After a pause the point starts from the cursor instead of streaking across the page.
    if (point && now - lastInput > 450 && Math.hypot(next.x - point.x, next.y - point.y) > 160) point = undefined;
    target = next;
    lastInput = now;
    schedule();
  }

  function track(event) {
    if (!enabled() || event.pointerType === 'touch') return;
    if (event.target.closest?.('video')) return;
    aim(event.clientX, event.clientY);
  }
  function touch(event) {
    if (!enabled() || event.touches.length !== 1) return;
    if (event.type === 'touchstart') point = undefined;
    aim(event.touches[0].clientX, event.touches[0].clientY);
  }

  function changed() {
    palette();
    if (enabled()) return;
    cancelAnimationFrame(frame);
    frame = 0;
    cells.clear();
    target = point = undefined;
    if (bounds) ctx.clearRect(...bounds);
    bounds = undefined;
  }
  const invalidate = () => { dirty = true; schedule(); };

  addEventListener('scroll', invalidate, { passive: true });
  addEventListener('resize', resize);
  document.addEventListener('pointermove', track, { passive: true });
  document.addEventListener('touchstart', touch, { passive: true });
  document.addEventListener('touchmove', touch, { passive: true });
  document.addEventListener('themechange', palette);
  document.addEventListener('motionchange', changed);
  document.addEventListener('langchange', invalidate);
  document.addEventListener('visibilitychange', schedule);
  new ResizeObserver(invalidate).observe(main);
  document.fonts.ready.then(() => { palette(); invalidate(); });
  resize();
}
