export function atmosphere(enabled) {
  const canvas = document.querySelector('.trail');
  const ctx = canvas.getContext('2d');
  const splice = document.querySelector('.splice');
  const textZones = [...document.querySelectorAll('h1, h2, h3, .intro p, .about p, .case-description')];
  const letters = [...document.querySelectorAll('[data-morph]')].flatMap(word => {
    word.classList.add('word');
    const spans = [...word.textContent].map(character => {
      const node = document.createElement('span');
      node.className = 'glyph';
      node.textContent = node.dataset.letter = character === ' ' ? '\u00a0' : character;
      node.setAttribute('aria-hidden', 'true');
      return { node, box: undefined, amount: 0, weight: 600, tilt: 0 };
    });
    word.replaceChildren(...spans.map(({ node }) => node));
    return spans;
  });

  const gridX = 10, gridY = 12, lifetime = 2260;
  const cells = new Map();
  let pointer, tail, bounds, spliceBox, occupied = [];
  let frame = 0, last = 0, measure = true;
  let ink = '#000';

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (ctx) ctx.font = '9px Departure, monospace';
    bounds = undefined;
    measure = true;
    drawPixel();
  }

  function refresh() {
    for (const letter of letters) letter.box = letter.node.getBoundingClientRect();
    occupied = textZones.map(node => node.getBoundingClientRect()).filter(box => box.height && box.bottom >= 0 && box.top <= innerHeight);
    spliceBox = splice.getBoundingClientRect();
    measure = false;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!enabled()) return;
    const dt = Math.min(now - last || 16, 42);
    last = now;
    if (pointer?.expires < now) pointer = undefined;
    if (measure && (pointer || cells.size)) refresh();

    if (pointer) {
      tail ||= { x: pointer.x, y: pointer.y };
      const mix = 1 - Math.exp(-dt / 68);
      const dx = (pointer.x - tail.x) * mix;
      const dy = (pointer.y - tail.y) * mix;
      const distance = Math.hypot(dx, dy);
      if (distance > 1.1 || pointer.fresh) {
        const steps = Math.max(1, Math.min(16, Math.ceil(distance / 4)));
        for (let i = 1; i <= steps; i++) stamp(tail.x + dx * i / steps, tail.y + dy * i / steps, now, distance);
        tail.x += dx;
        tail.y += dy;
      }
      pointer.fresh = false;
    }

    let moving = false;
    for (const letter of letters) {
      const { box } = letter;
      if (!box) continue;
      const reach = Math.max(115, Math.min(320, box.height * 1.62));
      const dist = pointer ? Math.hypot(pointer.x - box.x - box.width / 2, (pointer.y - box.y - box.height / 2) * 1.17) : reach;
      const target = Math.max(0, 1 - dist / reach) ** 1.65;
      letter.amount = Math.abs(letter.amount - target) < .003 ? target : letter.amount + (target - letter.amount) * (1 - Math.exp(-dt / 125));
      const weight = 600 + Math.round(letter.amount * 270);
      const tilt = Math.round(letter.amount * 145) / 10;
      if (weight !== letter.weight) letter.node.style.setProperty('--weight', weight);
      if (tilt !== letter.tilt) letter.node.style.setProperty('--tilt', -tilt + 'deg');
      letter.weight = weight;
      letter.tilt = tilt;
      moving ||= target !== letter.amount;
    }
    paint(now);
    if (moving || cells.size || pointer?.expires || (pointer && tail && Math.hypot(pointer.x - tail.x, pointer.y - tail.y) > 1.1)) schedule();
  }

  function stamp(x, y, now, speed) {
    const col = Math.round(x / gridX), row = Math.round(y / gridY);
    const width = 47 + Math.min(13, speed * .27);
    for (let j = -5; j <= 5; j++) {
      for (let i = -6; i <= 6; i++) {
        const gx = (col + i) * gridX, gy = (row + j) * gridY;
        const force = 1 - Math.hypot((gx - x) * .93, (gy - y) * 1.05) / width;
        if (force < .12) continue;
        const key = (row + j) * 4096 + col + i;
        const old = cells.get(key);
        if (old && old.force - (now - old.time) / lifetime > force - .055) continue;
        if (!old && cells.size >= 1550) cells.delete(cells.keys().next().value);
        cells.set(key, { x: gx, y: gy, force, time: now, accent: Math.abs(key) % 137 === 0 });
      }
    }
  }

  function shade(x, y) {
    let opacity = 1;
    if (spliceBox && y > spliceBox.top - 13 && y < spliceBox.bottom + 13) {
      opacity = 1 - .8 * Math.min(1, (y - spliceBox.top + 13) / 35, (spliceBox.bottom + 13 - y) / 35);
    }
    for (const box of occupied) {
      const fade = Math.max(0, x - box.right, box.left - x, y - box.bottom, box.top - y);
      if (fade < 24) opacity = Math.min(opacity, .16 + fade / 29);
    }
    return opacity;
  }

  function paint(now) {
    if (!ctx) return;
    if (bounds) ctx.clearRect(...bounds);
    bounds = undefined;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const [key, { x, y, force, time, accent }] of cells) {
      const age = (now - time) / lifetime;
      const ripple = Math.sin(x / 23 + y / 20 - age * 6) * .035;
      const power = force - age + ripple;
      if (power <= .05) {
        cells.delete(key);
        continue;
      }
      const char = power > .58 ? 'o' : power > .33 ? '>' : power > .13 ? '−' : '·';
      ctx.fillStyle = accent && power > .65 ? '#ff005e' : ink;
      ctx.globalAlpha = Math.min(.39, power * .58) * shade(x, y);
      ctx.fillText(char, x, y + 6);
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x + gridX); bottom = Math.max(bottom, y + gridY);
    }
    if (cells.size) bounds = [left - 2, top - 4, right - left + 6, bottom - top + 7];
  }

  function track(event) {
    if (!enabled() || event.target.closest('header, .entry, video')) return;
    const touch = event.pointerType === 'touch';
    if (touch && event.type !== 'pointerdown') return;
    const { clientX: x, clientY: y } = event;
    if (!tail || Math.hypot(tail.x - x, tail.y - y) > 270) tail = { x, y };
    pointer = { x, y, fresh: !pointer || touch, expires: touch ? performance.now() + 570 : undefined };
    if (event.target.closest('.splice')) {
      splice.style.setProperty('--touch-x', (x - innerWidth / 2) * .12 + 'px');
      splice.style.setProperty('--touch-y', (y - splice.getBoundingClientRect().top) * .1 + 'px');
    }
    schedule();
  }

  function reset() {
    pointer = tail = undefined;
    measure = true;
    if (enabled()) schedule();
  }

  function modeChanged() {
    ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    drawPixel();
    if (enabled()) return;
    cancelAnimationFrame(frame);
    frame = 0;
    cells.clear();
    reset();
    paint(performance.now());
    for (const letter of letters) {
      letter.amount = 0;
      letter.weight = 600;
      letter.tilt = 0;
      letter.node.style.removeProperty('--weight');
      letter.node.style.removeProperty('--tilt');
    }
  }

  const pixel = document.querySelector('[data-pixel]');
  function drawPixel() {
    const overlay = pixel.querySelector('canvas');
    const style = getComputedStyle(pixel);
    const fontSize = parseFloat(style.fontSize);
    const rect = pixel.getBoundingClientRect();
    if (!rect.width) return;
    const size = fontSize / 25;
    overlay.width = Math.ceil(rect.width / size) + 6;
    overlay.height = 35;
    const buffer = overlay.getContext('2d');
    if (!buffer) return;
    buffer.font = 'italic 25px Instrument, serif';
    buffer.letterSpacing = (parseFloat(style.letterSpacing) || 0) / size + 'px';
    buffer.fillStyle = ink;
    buffer.fillText(pixel.textContent.trim(), 2, 25);
    overlay.style.width = overlay.width * size + 'px';
    overlay.style.height = overlay.height * size + 'px';
    overlay.style.left = -size * 2 + 'px';
    overlay.style.top = (rect.height - 32 * size) / 2 + 'px';
  }

  resize();
  document.fonts.ready.then(resize);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', reset, { passive: true });
  document.addEventListener('pointermove', track, { passive: true });
  document.addEventListener('pointerdown', track, { passive: true });
  document.documentElement.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') reset(); });
  document.querySelector('header').addEventListener('pointerenter', reset);
  splice.addEventListener('pointerleave', () => {
    splice.style.removeProperty('--touch-x');
    splice.style.removeProperty('--touch-y');
  });
  document.addEventListener('toggle', () => { measure = true; }, true);
  document.addEventListener('themechange', modeChanged);
  document.addEventListener('motionchange', modeChanged);
  modeChanged();
}
