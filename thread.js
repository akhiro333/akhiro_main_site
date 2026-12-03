// A line of ASCII that rolls through the B-side as you scroll. It comes in from above, crosses every
// sheet of the collage in turn and runs out below the last one. Its head follows the scroll; the part
// already laid stays, with a pink pulse and a short glitch running along it now and then.
// The canvas is blended as a difference, so the line is black on the page and inverts whatever picture it crosses.

const SET = '-/|\\.:\'`+*o@#01<>';
const G = ch => SET.indexOf(ch);
const FLICK = [...'01<>/\\|#'].map(G);
const BUDS = [...'@o*+'].map(G);
const CW = 8, CH = 12, TILE = 14;
const clamp = n => Math.min(1, Math.max(0, n));

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// clear: a selector for text inside the host that the thread must not run over.
export function thread(host, { motionOn = () => true, stops = () => [], clear = '', seed = 9 } = {}) {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'thread';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  const atlas = document.createElement('canvas');
  const pen = atlas.getContext('2d');
  let cells = [], reach = [], W = 0, H = 0, VH = 0, length = 0, dpi = 1, tile = TILE;
  let head = 0, goal = 0, raf = 0, last = 0, visible = false;
  const life = { pulse: -1, next: 0, slip: 0, from: 0, to: 0, dx: 0 };

  function paint() {
    dpi = Math.min(devicePixelRatio || 1, 2);
    tile = Math.ceil(TILE * dpi);
    atlas.width = tile * SET.length;
    atlas.height = tile * 2;
    // The mono is a pixel face: its glyphs are set on whole device pixels, or every stroke comes out half as bright.
    pen.textBaseline = 'alphabetic';
    pen.textAlign = 'left';
    pen.font = `${11 * dpi}px "Folio Mono", monospace`;
    const inset = Math.round((tile - pen.measureText('M').width) / 2), drop = Math.round(tile / 2 + 3.5 * dpi);
    // In a difference blend white gives the opposite of the page; the second row is the colour that turns pink on it.
    ['#fff', root.dataset.theme === 'dark' ? '#ff005e' : '#00ffa1'].forEach((colour, row) => {
      pen.fillStyle = colour;
      [...SET].forEach((ch, i) => pen.fillText(ch, i * tile + inset, row * tile + drop));
    });
  }

  function build() {
    const box = host.getBoundingClientRect();
    W = Math.round(box.width); H = Math.round(box.height);
    if (!W || !H) return;
    // The canvas is one screen tall (plus a margin) and travels down the block with the scroll.
    VH = Math.min(H, innerHeight + 480);
    canvas.style.height = VH + 'px';
    canvas.width = Math.round(W * dpi);
    canvas.height = Math.round(VH * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    const rand = mulberry(seed * 7919 + Math.round(W / 40));
    const sheets = stops().map(node => node.getBoundingClientRect()).filter(r => r.width > 20)
      .map(r => ({ left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height }))
      .sort((a, b) => a.top - b.top);
    if (!sheets.length) { cells = []; return; }

    // Waypoints: in at one upper corner of a sheet, across it, out at the opposite lower corner.
    const first = sheets[0], end = sheets[sheets.length - 1];
    const narrow = W < 700;
    const points = narrow
      ? [[first.left + first.width * .7, Math.max(0, first.top - 46)], [first.left + first.width * .4, first.top - 16]]
      : [[first.left + first.width * .78, Math.max(0, first.top - 200)], [first.left + first.width * .5, first.top - 90]];
    // Every sheet is left by its lower right corner: the captions sit under the left one.
    sheets.forEach((s, i) => {
      const x = f => s.left + s.width * f, y = f => s.top + s.height * f;
      if (i % 2) points.push([x(.84), y(.14)], [x(.3), y(.46)], [x(.62), y(.74)], [x(.93), y(.96)]);
      else points.push([x(.16), y(.2)], [x(.52), y(.5)], [x(.9), y(.9)]);
      const next = sheets[i + 1];
      // between two sheets it keeps to the right, clear of the caption (on a phone: right along the edge)
      if (next) points.push([narrow ? W - 12 : Math.min(W - 30, Math.max(x(1) + 30, next.left + next.width * .7)), (s.top + s.height + next.top) / 2 + 20]);
    });
    points.push([Math.min(W - (narrow ? 12 : 40), end.left + end.width * .98), end.top + end.height + 90], [Math.min(W - (narrow ? 20 : 70), end.left + end.width * .9), Math.min(H - 20, end.top + end.height + 190)]);

    // A Catmull-Rom curve through the waypoints, walked in small steps.
    const map = new Map();
    // Lines of text the thread must not cross: it breaks off before them and carries on after.
    const words = [];
    if (clear) {
      const range = document.createRange();
      for (const node of host.querySelectorAll(clear)) {
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 2) words.push([r.left - box.left - 9, r.top - box.top - 5, r.right - box.left + 9, r.bottom - box.top + 5]);
      }
    }
    const put = (x, y, glyph, at, kind, over) => {
      const c = Math.round(x / CW), r = Math.round(y / CH);
      if (c < 1 || c * CW > W - 4 || r < 0 || r * CH > H) return;
      const cx = c * CW, cy = r * CH;
      for (const w of words) if (cx > w[0] && cx < w[2] && cy > w[1] && cy < w[3]) return;
      const key = r * 4096 + c, old = map.get(key);
      if (old && old.kind >= kind) return;
      map.set(key, { x: c * CW, y: r * CH, g: glyph, at, kind, over });
    };
    const on = (x, y) => sheets.some(s => x > s.left - 4 && x < s.left + s.width + 4 && y > s.top - 4 && y < s.top + s.height + 4);
    const glyphFor = angle => {
      const c = Math.cos(angle), s = Math.sin(angle);
      return Math.abs(c) > .9 ? G('-') : Math.abs(s) > .9 ? G('|') : c * s > 0 ? G('\\') : G('/');
    };
    const shoot = (x, y, angle, len, at, curl) => {
      let k = 0;
      for (let s = 0; s < len; s += 4) {
        k = Math.max(-.12, Math.min(.12, (k + (rand() - .5) * .01) * .97 + curl));
        angle += k * 4;
        x += Math.cos(angle) * 4; y += Math.sin(angle) * 4;
        put(x, y, glyphFor(angle), at + s * .6, 2, on(x, y));
      }
      put(x, y, G('@'), at + len * .6, 4, on(x, y));
      for (const [dx, dy, ch] of [[CW, 0, 'o'], [-CW, 0, 'o'], [0, CH, '*'], [0, -CH, '*']]) if (rand() < .65) put(x + dx, y + dy, G(ch), at + len * .6 + 6, 4, on(x + dx, y + dy));
    };
    const P = i => points[Math.max(0, Math.min(points.length - 1, i))];
    let travelled = 0, px = points[0][0], py = points[0][1], sinceShoot = 120, top = -Infinity;
    reach = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      const span = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const n = Math.max(2, Math.ceil(span / 3));
      for (let j = 1; j <= n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        const x = .5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3);
        const y = .5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3);
        const step = Math.hypot(x - px, y - py);
        if (step < .5) continue;
        const angle = Math.atan2(y - py, x - px);
        travelled += step; sinceShoot += step;
        px = x; py = y;
        top = Math.max(top, y);
        reach.push([travelled, top]);
        const over = on(x, y);
        put(x, y, glyphFor(angle), travelled, 3, over);
        // mould on both sides of the stem: thicker in some stretches, bare in others
        const fur = over ? 0 : .06 + .4 * Math.max(0, Math.sin(travelled / 150 + seed));
        for (const side of [-1, 1]) {
          if (rand() > fur) continue;
          const d = (1 + ((rand() * 2.2) | 0)) * 8.5;
          const mx = x + Math.cos(angle + side * 1.57) * d, my = y + Math.sin(angle + side * 1.57) * d;
          put(mx, my, G(d > 12 ? (rand() < .5 ? '.' : '\'') : rand() < .5 ? ':' : '+'), travelled + 14, 1, on(mx, my));
        }
        if (sinceShoot > 230 + rand() * 160) {
          sinceShoot = 0;
          const side = rand() < .5 ? 1 : -1;
          shoot(x, y, angle + side * (.7 + rand() * .6), 60 + rand() * 90, travelled, side * (.0012 + rand() * .0016));
        }
      }
    }
    length = travelled;
    cells = [...map.values()];
    scroll(true);
  }

  // The head keeps to a line two thirds down the screen.
  function scroll(jump) {
    const rect = host.getBoundingClientRect();
    const line = innerHeight * .68 - rect.top;
    let lo = 0, hi = reach.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (reach[mid][1] < line) lo = mid + 1; else hi = mid; }
    goal = !motionOn() ? length + 400 : !reach.length || line <= reach[0][1] ? 0 : reach[lo][1] < line ? length + 400 : reach[lo][0];
    if (jump === true || !motionOn()) head = goal;
    wake();
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const settled = Math.abs(goal - head) < .5;
    if (settled && now - last < 30) { wake(); return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const animated = motionOn();
    head = settled ? goal : head + (goal - head) * (1 - Math.exp(-dt * 4.2));
    if (animated) {
      if (life.pulse >= 0) { life.pulse += dt * 640; if (life.pulse > head) { life.pulse = -1; life.next = now + 2400 + Math.random() * 3600; } }
      else if (now > life.next && head > 200) life.pulse = 0;
      if (now > life.slip && head > 200 && Math.random() < dt * .5) {
        life.slip = now + 90 + Math.random() * 140;
        life.from = Math.random() * head * .9;
        life.to = life.from + 50 + Math.random() * 120;
        life.dx = (Math.random() < .5 ? -1 : 1) * CW * (1 + ((Math.random() * 2) | 0));
      }
    }
    const beat = Math.floor(now / 380);
    const offset = Math.round(Math.min(H - VH, Math.max(0, -host.getBoundingClientRect().top - 240)));
    const top = offset - 10, bottom = offset + VH + 10;
    canvas.style.transform = `translate3d(0, ${offset}px, 0)`;
    ctx.clearRect(0, 0, W, VH);
    for (const cell of cells) {
      if (cell.at > head || cell.y < top || cell.y > bottom) continue;
      const age = head - cell.at;
      let row = animated && age < 70 && head < length ? 1 : 0, glyph = cell.g, shift = 0;
      if (animated) {
        if (row && cell.kind > 1 && age < 34) glyph = FLICK[(Math.random() * FLICK.length) | 0];
        if (life.pulse >= 0 && Math.abs(cell.at - life.pulse) < 22) row = 1;
        if (now < life.slip && cell.at >= life.from && cell.at <= life.to) { shift = life.dx; row = 1; glyph = FLICK[(Math.random() * FLICK.length) | 0]; }
        else if (cell.kind === 4) glyph = BUDS[(beat + cell.x + cell.y) % BUDS.length];
      }
      ctx.globalAlpha = clamp(age / 24) * (cell.kind === 1 ? .7 : 1);
      ctx.drawImage(atlas, glyph * tile, row * tile, tile, tile, cell.x + shift - TILE / 2, cell.y - offset - TILE / 2, TILE, TILE);
    }
    ctx.globalAlpha = 1;
    if (!settled || (animated && head > 200)) wake();
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  let rebuild = 0;
  const refresh = () => { clearTimeout(rebuild); rebuild = setTimeout(() => { paint(); build(); }, 140); };
  addEventListener('scroll', () => { if (visible) scroll(); }, { passive: true });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { last = performance.now(); scroll(); } }, { rootMargin: '20% 0px' }).observe(host);
  new ResizeObserver(refresh).observe(host);
  document.addEventListener('themechange', () => { paint(); wake(); });
  document.addEventListener('motionchange', () => scroll(true));
  document.addEventListener('langchange', () => requestAnimationFrame(refresh));
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(refresh);
  for (const img of host.querySelectorAll('img')) if (!img.complete) img.addEventListener('load', refresh, { once: true });
  paint();
  build();
  return { refresh };
}
