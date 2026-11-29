export function atmosphere(enabled) {
  const canvas = document.querySelector('.trail');
  const ctx = canvas.getContext('2d');
  const textZones = [...document.querySelectorAll('h1, h2, h3, .intro p, .about p, .case-description')];
  const letters = [...document.querySelectorAll('[data-morph]')].flatMap(word => {
    word.classList.add('word');
    const spans = [...word.textContent].map(character => {
      const node = document.createElement('span');
      node.className = character === ' ' ? 'glyph space' : 'glyph';
      node.textContent = node.dataset.letter = character === ' ' ? '\u00a0' : character;
      node.setAttribute('aria-hidden', 'true');
      return { node, box: undefined, amount: 0, weight: 600, tilt: 0 };
    });
    word.replaceChildren(...spans.map(({ node }) => node));
    return spans;
  });

  const gridX = 9, gridY = 10, lifetime = 1650;
  const cells = new Map();
  let pointer, tail, bounds, occupied = [];
  let frame = 0, last = 0, measure = true;
  let ink = '#000';
  const stamps = document.createElement('canvas');
  const symbols = ['o', '>', '−', '·'];
  function prepareStamps() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    stamps.width = 14 * symbols.length * scale;
    stamps.height = 16 * scale;
    const brush = stamps.getContext('2d');
    brush.scale(scale, scale);
    brush.fillStyle = ink;
    brush.font = '9px Departure, monospace';
    symbols.forEach((symbol, index) => brush.fillText(symbol, index * 14 + 1, 11));
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    prepareStamps();
    bounds = undefined;
    measure = true;
    drawPixel();
  }

  function refresh() {
    for (const letter of letters) letter.box = letter.node.getBoundingClientRect();
    occupied = textZones.map(node => node.getBoundingClientRect()).filter(box => box.height && box.bottom >= 0 && box.top <= innerHeight);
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
      // Integrate the spring in small steps, including the turn after the hand stops.
      tail ||= { x: pointer.x, y: pointer.y, vx: 0, vy: 0 };
      const steps = Math.ceil(dt / 8);
      const h = dt / steps / 1000;
      for (let i = 0; i < steps; i++) {
        tail.vx += ((pointer.x - tail.x) * 245 - tail.vx * 18) * h;
        tail.vy += ((pointer.y - tail.y) * 245 - tail.vy * 18) * h;
        const dx = tail.vx * h, dy = tail.vy * h;
        tail.x += dx;
        tail.y += dy;
        if (Math.hypot(dx, dy) > .17 || pointer.fresh)
          stamp(tail.x + scrollX, tail.y + scrollY, now, tail.vx, tail.vy);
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
      const weight = 600 + 4 * Math.round(letter.amount * 67);
      const tilt = Math.round(letter.amount * 58) / 4;
      if (weight !== letter.weight) letter.node.style.setProperty('--weight', weight);
      if (tilt !== letter.tilt) letter.node.style.setProperty('--tilt', -tilt + 'deg');
      letter.weight = weight;
      letter.tilt = tilt;
      moving ||= target !== letter.amount;
    }
    paint(now);
    const springMoving = pointer && tail && (
      Math.hypot(pointer.x - tail.x, pointer.y - tail.y) > 1 || Math.hypot(tail.vx, tail.vy) > 8
    );
    if (moving || cells.size || pointer?.expires || springMoving) schedule();
  }

  function stamp(x, y, now, vx, vy) {
    const col = Math.round(x / gridX), row = Math.round(y / gridY);
    const speed = Math.hypot(vx,vy);
    const width = 32 + Math.min(13,speed * .009);
    const length = width * (1 + Math.min(.64,speed / 2100));
    const ax = speed ? vx / speed : 1, ay = speed ? vy / speed : 0;
    for (let j = -5; j <= 5; j++) {
      for (let i = -6; i <= 6; i++) {
        const gx = (col + i) * gridX, gy = (row + j) * gridY;
        const dx = gx - x, dy = gy - y;
        const along = (dx * ax + dy * ay) / length;
        const across = (dy * ax - dx * ay) / width;
        const force = 1 - Math.hypot(along,across);
        if (force < .12) continue;
        const key = (row + j) * 4096 + col + i;
        const old = cells.get(key);
        if (old && old.force - (now - old.time) / lifetime > force - .055) continue;
        if (!old && cells.size >= 1550) cells.delete(cells.keys().next().value);
        cells.set(key, { x: gx, y: gy, force, time: now, dx: Math.tanh(vx / 1250) * 8, dy: Math.tanh(vy / 1250) * 8 });
      }
    }
  }

  function shade(x, y) {
    let opacity = 1;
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
    const tile = stamps.width / symbols.length;
    for (const [key, cell] of cells) {
      const { force, time } = cell;
      const age = (now - time) / lifetime;
      const recoil = Math.sin(age * Math.PI * 2) * (1 - age);
      const x = Math.round(cell.x - scrollX + cell.dx * recoil);
      const y = Math.round(cell.y - scrollY + cell.dy * recoil);
      const power = force - age * .84;
      if (age >= 1 || power <= .05) {
        cells.delete(key);
        continue;
      }
      if (y < -12 || y > innerHeight + 12) continue;
      const symbol = power > .58 ? 0 : power > .33 ? 1 : power > .13 ? 2 : 3;
      ctx.globalAlpha = Math.min(.56, power * .88) * shade(x, y);
      ctx.drawImage(stamps, symbol * tile, 0, tile, stamps.height, x - 1, y - 5, 14, 16);
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x + gridX); bottom = Math.max(bottom, y + gridY);
    }
    if (left !== Infinity) bounds = [left - 2, top - 7, right - left + 10, bottom - top + 13];
  }

  function track(event) {
    if (!enabled() || event.target.closest('header, .entry, video')) return;
    const touch = event.pointerType === 'touch';
    if (touch && event.type !== 'pointerdown') return;
    const { clientX: x, clientY: y } = event;
    if (tail && Math.hypot(tail.x - x, tail.y - y) > 400) tail = undefined;
    pointer = { x, y, fresh: !pointer || touch, expires: touch ? performance.now() + 570 : undefined };
    schedule();
  }

  function reset() {
    pointer = tail = undefined;
    measure = true;
    if (enabled()) schedule();
  }

  function modeChanged() {
    ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    prepareStamps();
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
  const overlay = pixel.querySelector('canvas');
  const pen = pixel.querySelector('.pen-ink');
  let pixelTimer, rasterReady = false, pixelVisible = false;

  function drawPixel() {
    const style = getComputedStyle(pen);
    const fontSize = parseFloat(style.fontSize);
    const width = pen.offsetWidth;
    if (!width || !rasterReady) return;
    const units = 34;
    const size = fontSize / units, pad = 4, baseline = units + 2;
    overlay.width = Math.ceil(width / size) + pad * 2;
    overlay.height = units + 15;
    const buffer = overlay.getContext('2d', { willReadFrequently: true });
    buffer.font = `italic 400 ${units}px Instrument, serif`;
    buffer.letterSpacing = (parseFloat(style.letterSpacing) || 0) / size + 'px';
    buffer.fillStyle = ink;
    buffer.fillText(pen.textContent,pad,baseline);
    const { data } = buffer.getImageData(0,0,overlay.width,overlay.height);
    buffer.clearRect(0,0,overlay.width,overlay.height);
    for (let y=0; y<overlay.height; y++) for (let x=0; x<overlay.width; x++) {
      if (data[(y*overlay.width+x)*4+3]>=94) buffer.fillRect(x,y,1,1);
    }
    overlay.style.width = overlay.width*size+'px';
    overlay.style.height = overlay.height*size+'px';
    overlay.style.left = -pad*size+'px';
    overlay.style.top = pixel.querySelector('i').offsetTop-baseline*size+'px';
  }

  function resetRaster() {
    clearTimeout(pixelTimer);
    pixel.removeAttribute('data-raster');
    if (!rasterReady || !pixelVisible || !enabled() || document.hidden) return;
    pixelTimer = setTimeout(() => {
      pixel.setAttribute('data-raster','');
      pixelTimer = setTimeout(resetRaster,190);
    },3000+Math.random()*4800);
  }

  const pixelObserver = new IntersectionObserver(([entry]) => {
    pixelVisible = entry.isIntersecting;
    resetRaster();
  }, {threshold:.55});
  pixelObserver.observe(pixel);

  resize();
  document.fonts.load('italic 400 34px Instrument').then(loaded => {
    rasterReady = loaded.length > 0;
    resize();
    resetRaster();
  });
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', reset, { passive: true });
  document.addEventListener('pointermove', track, { passive: true });
  document.addEventListener('pointerdown', track, { passive: true });
  document.documentElement.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') reset(); });
  document.querySelector('header').addEventListener('pointerenter', reset);
  document.addEventListener('toggle', () => { measure = true; }, true);
  document.addEventListener('themechange', modeChanged);
  document.addEventListener('motionchange', modeChanged);
  document.addEventListener('motionchange', resetRaster);
  document.addEventListener('visibilitychange', resetRaster);

  modeChanged();
}
