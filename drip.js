// ASCII that behaves like melting snow on the Slub block.
// It lies in uneven drifts on the top edge. Now and then a drop swells under a drift, lets go and
// falls. When it lands on a line of text or on the window it stumbles: it runs along the top to the
// nearer end and falls on. At the bottom the drops pile up; the pile slowly leaks through the edge
// and dissolves on the black below.

const SET = '.,:;\'+*o%#@_';
const G = ch => SET.indexOf(ch);
const CW = 8, CH = 12, TILE = 14;
const GRAVITY = 1150, TERMINAL = 540, RUN = 185;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The drop, head down: [column, row, glyph].
const DROP = [[0, 0, '@'], [-1, -1, '+'], [0, -1, '#'], [1, -1, '+'], [0, -2, ':'], [0, -3, '.']].map(([c, r, ch]) => [c, r, G(ch)]);
const SMALL = [[0, 0, '@'], [0, -1, '*'], [0, -2, '.']].map(([c, r, ch]) => [c, r, G(ch)]);
// The same drop running along a ledge, head first.
const RUNNING = [[0, 0, '@'], [-1, 0, '#'], [-2, 0, ':'], [-3, 0, '.']].map(([c, r, ch]) => [c, r, G(ch)]);
const PILE = [...'@#%*+:.'].map(G);
const DRIFT = [...'@#%*+;:,.'].map(G);

export function drip(host, options = {}) {
  const {
    motionOn = () => true,
    solid = '',            // text the drops stumble on
    boxes = '',            // whole boxes they stumble on
    above = 54,            // room over the top edge for the drifts, px
    below = 120,           // room under the bottom edge for the leak, px
    seed = 4
  } = options;

  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'drip';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const atlas = document.createElement('canvas');
  const pen = atlas.getContext('2d');
  const range = document.createRange();
  let W = 0, H = 0, cols = 0, dpi = 1, tile = TILE;
  let up = [], down = [], pile = [], leak = [], sources = [], solids = [];
  let drops = [], specks = [], raf = 0, last = 0, visible = false, nextDrop = 0;
  let rand = mulberry(seed);

  // Rows: 0 — over the block (black on pink), 1 — over the page above (its ink), 2 — below the block (pink on black).
  function paint() {
    const cs = getComputedStyle(root);
    dpi = Math.min(devicePixelRatio || 1, 2);
    tile = Math.ceil(TILE * dpi);
    atlas.width = tile * SET.length;
    atlas.height = tile * 3;
    // The mono is a pixel face: its glyphs are set on whole device pixels, or every stroke comes out half as bright.
    pen.textBaseline = 'alphabetic';
    pen.textAlign = 'left';
    pen.font = `${11 * dpi}px "Folio Mono", monospace`;
    const inset = Math.round((tile - pen.measureText('M').width) / 2), drop = Math.round(tile / 2 + 3.5 * dpi);
    ['#000', cs.getPropertyValue('--ink').trim() || '#000', cs.getPropertyValue('--accent').trim() || '#ff005e'].forEach((colour, row) => {
      pen.fillStyle = colour;
      [...SET].forEach((ch, i) => pen.fillText(ch, i * tile + inset, row * tile + drop));
    });
  }

  function measure() {
    solids = [];
    const box = host.getBoundingClientRect();
    const add = (r, cutTop = 0, cutBottom = 0) => {
      if (r.width < 3 || r.height < 3) return;
      solids.push({ l: r.left - box.left - 2, r: r.right - box.left + 2, t: r.top - box.top + cutTop, b: r.bottom - box.top - cutBottom });
    };
    if (boxes) for (const node of host.querySelectorAll(boxes)) add(node.getBoundingClientRect());
    if (!solid) return;
    for (const node of host.querySelectorAll(solid)) {
      const size = parseFloat(getComputedStyle(node).fontSize);
      if (size < 80) {
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) add(r, r.height * .2, r.height * .12);
        continue;
      }
      // Big type: every letter is its own ledge, at its own height.
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        [...text.data].forEach((ch, i) => {
          if (!ch.trim()) return;
          range.setStart(text, i); range.setEnd(text, i + 1);
          const r = range.getBoundingClientRect();
          const tall = /[bdfhklt0-9A-ZА-ЯЁбдф]/.test(ch);
          const baseline = r.top + r.height * .8;
          add({ left: r.left, right: r.right, top: baseline - size * (tall ? .74 : .54), bottom: baseline, width: r.width, height: size });
        });
      }
    }
  }

  function build() {
    const box = host.getBoundingClientRect();
    W = Math.round(box.width); H = Math.round(box.height);
    if (!W || !H) return;
    canvas.style.top = -above + 'px';
    canvas.style.height = H + above + below + 'px';
    canvas.width = Math.round(W * dpi);
    canvas.height = Math.round((H + above + below) * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    cols = Math.ceil(W / CW) + 1;
    rand = mulberry(seed * 7919 + Math.round(W / 40));
    const lattice = Array.from({ length: 256 }, rand);
    const noise = x => { const i = Math.floor(x), f = x - i; return lattice[i & 255] + (lattice[(i + 1) & 255] - lattice[i & 255]) * smooth(f); };

    // Drifts: a few mounds of different size with bare edge between them.
    up = new Array(cols).fill(0); down = new Array(cols).fill(0);
    pile = new Array(cols).fill(0); leak = new Array(cols).fill(0);
    sources = [];
    const mounds = Math.max(2, Math.round(W / 330));
    for (let m = 0; m < mounds; m++) {
      const centre = (m + .25 + rand() * .5) / mounds * cols;
      const half = 4 + rand() * (W < 700 ? 5 : 10), height = 1.4 + rand() * 2.8;
      for (let c = Math.max(0, Math.floor(centre - half)); c < Math.min(cols, centre + half); c++) {
        const bell = Math.cos(((c - centre) / half) * Math.PI / 2) ** 1.5;
        const h = height * bell * (.7 + .5 * noise(c / 3 + m * 9));
        up[c] = Math.max(up[c], h);
        down[c] = Math.max(down[c], h * (.25 + .35 * noise(c / 2 + 50 + m * 7)));
      }
      sources.push(Math.round(centre + (rand() - .5) * half * .8));
    }
    // Something has already dripped before anybody looked.
    for (const source of sources) {
      const amount = 2.2 + rand() * 2.6, spread = 3 + rand() * 4;
      for (let c = Math.max(0, source - 12); c < Math.min(cols, source + 12); c++) pile[c] += amount * Math.exp(-(((c - source) / spread) ** 2));
    }
    drops = []; specks = [];
    measure();
    wake();
  }

  function spawn(now) {
    const col = sources[(Math.random() * sources.length) | 0] + (((Math.random() - .5) * 6) | 0);
    if (col < 2 || col > cols - 3 || drops.some(d => Math.abs(d.col - col) < 4 && d.state === 'swell')) return;
    drops.push({ col, x: col * CW, y: (down[col] | 0) * CH + CH / 2, vy: 0, dir: 0, turns: 0, state: 'swell', born: now, shape: Math.random() < .3 ? SMALL : DROP, fade: 1, step: 0 });
  }

  function land(drop) {
    const mass = drop.shape === SMALL ? 3 : 6;
    for (let n = 0; n < mass; n++) {
      let c = clamp(Math.round(drop.x / CW) + (((Math.random() - .5) * 4.4) | 0), 0, cols - 1);
      // a grain rolls to the lower neighbour, as sand does
      for (let k = 0; k < 3; k++) {
        const l = pile[c - 1] ?? 99, r = pile[c + 1] ?? 99;
        if (l < pile[c] - .6 && l <= r) c--; else if (r < pile[c] - .6) c++; else break;
      }
      pile[c] += 1;
    }
    splash(drop.x, H - (pile[Math.round(drop.x / CW)] || 0) * CH, 3);
  }

  function splash(x, y, n) {
    for (let i = 0; i < n; i++) specks.push({ x: x + (Math.random() - .5) * 26, y: y - 4, vx: (Math.random() - .5) * 90, vy: -70 - Math.random() * 90, life: .34 + Math.random() * .2, age: 0, zone: 0, g: G(Math.random() < .5 ? '.' : '\'') });
  }

  function simulate(dt, now) {
    if (now > nextDrop && drops.length < 4) {
      spawn(now);
      nextDrop = now + 1500 + Math.random() * 2300;
    }
    drops = drops.filter(drop => {
      if (drop.state === 'swell') {
        if (now - drop.born > 900) { drop.state = 'fall'; drop.vy = 30; }
        return true;
      }
      if (drop.state === 'soak') { drop.fade -= dt * 3; return drop.fade > 0; }
      if (drop.state === 'run') {
        drop.x += drop.dir * RUN * dt;
        const ledge = drop.ledge;
        if (drop.x < ledge.l - 5 || drop.x > ledge.r + 5) { drop.state = 'fall'; drop.vy = 40; return true; }
        // a taller neighbour is a wall: turn round once, then give up and soak in
        if (solids.some(s => s !== ledge && s.t < ledge.t - 6 && s.b > ledge.t && drop.x + drop.dir * 6 > s.l && drop.x + drop.dir * 6 < s.r)) {
          if (++drop.turns > 1) { drop.state = 'soak'; splash(drop.x, drop.y, 2); } else drop.dir *= -1;
        }
        return true;
      }
      const before = drop.y;
      drop.vy = Math.min(TERMINAL, drop.vy + GRAVITY * dt);
      drop.y += drop.vy * dt;
      drop.step += drop.y - before;
      if (drop.step > CH * 2.4) { drop.step = 0; specks.push({ x: drop.x, y: drop.y - CH * 4, vx: 0, vy: 0, life: .32, age: 0, zone: 0, g: G('.') }); }
      const hit = solids.find(s => drop.x > s.l && drop.x < s.r && before <= s.t && drop.y >= s.t);
      if (hit) {
        drop.state = 'run';
        drop.ledge = hit;
        drop.y = hit.t - CH / 2;
        drop.dir = drop.x < (hit.l + hit.r) / 2 ? -1 : 1;
        splash(drop.x, hit.t, 2);
        return true;
      }
      const floor = H - (pile[clamp(Math.round(drop.x / CW), 0, cols - 1)] || 0) * CH - CH / 2;
      if (drop.y >= floor) { land(drop); return false; }
      return true;
    });
    // The pile leaks through the bottom edge, faster where it is higher.
    for (let c = 0; c < cols; c++) {
      if (pile[c] <= 0) continue;
      const rate = (.003 + .013 * pile[c]) * dt;
      pile[c] = Math.max(0, pile[c] - rate);
      leak[c] += rate * 3;
      if (leak[c] >= 1) {
        leak[c] -= 1;
        specks.push({ x: c * CW, y: H + CH / 2, vx: 0, vy: 12 + Math.random() * 22, life: 2.2 + Math.random() * 2, age: 0, zone: 2, g: -1 });
      }
    }
    specks = specks.filter(s => {
      s.age += dt;
      if (s.zone === 0) s.vy += GRAVITY * .5 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      return s.age < s.life;
    });
  }

  const stamp = (glyph, row, x, y, alpha = 1) => {
    if (alpha <= .02) return;
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(atlas, glyph * tile, row * tile, tile, tile, Math.round(x / CW) * CW - TILE / 2, Math.round(y / CH) * CH + above - TILE / 2, TILE, TILE);
  };

  function draw(now) {
    ctx.clearRect(0, 0, W, H + above + below);
    const maxUp = Math.floor((above - 6) / CH);
    for (let c = 0; c < cols; c++) {
      const x = c * CW;
      // drift over the edge and its underside inside the block
      const u = Math.min(maxUp, up[c]);
      for (let r = 0; r < u; r++) {
        const q = r / Math.max(1, up[c]);
        stamp(DRIFT[Math.min(DRIFT.length - 1, Math.floor(q * DRIFT.length + ((c * 7 + r * 3) % 3) * .5))], 1, x, -r * CH - CH / 2, r + 1 > u ? u - r : 1);
      }
      for (let r = 0; r < down[c]; r++) stamp(DRIFT[Math.min(DRIFT.length - 1, 2 + r * 2 + (c % 2))], 0, x, r * CH + CH / 2, r + 1 > down[c] ? down[c] - r : 1);
      // pile on the floor, and what has pushed through it
      const p = pile[c];
      for (let r = 0; r < p; r++) {
        const depth = p - r;
        stamp(PILE[Math.max(0, PILE.length - 1 - Math.floor(depth * 1.5) - ((c + r) % 2))], 0, x, H - r * CH - CH / 2, depth < 1 ? depth : 1);
      }
      const through = Math.min(4, (p - .5) / .8);
      for (let r = 0; r < through; r++) stamp(PILE[Math.min(PILE.length - 1, r * 2 + ((c + r) % 2))], 2, x, H + r * CH + CH / 2, Math.min(1, (through - r) * 1.4));
    }
    for (const drop of drops) {
      if (drop.state === 'swell') {
        const t = smooth((now - drop.born) / 900);
        const n = 1 + Math.floor(t * 2.99);
        for (let r = 0; r < n; r++) stamp(r === n - 1 ? G(t > .6 ? '@' : 'o') : G(r ? '#' : '%'), 0, drop.x, drop.y + r * CH);
        continue;
      }
      const falling = drop.state === 'fall';
      for (const [c, r, g] of falling ? drop.shape : RUNNING) stamp(g, 0, drop.x + (falling ? c : drop.dir * c) * CW, drop.y + r * CH, drop.fade);
    }
    for (const s of specks) {
      const left = 1 - s.age / s.life;
      if (s.zone === 2) stamp(PILE[Math.min(PILE.length - 1, 1 + Math.floor((1 - left) * 6))], 2, s.x, s.y, left * 2.4);
      else stamp(s.g, s.y < 0 ? 1 : 0, s.x, s.y, left * 1.5);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    if (motionOn()) simulate(dt, now);
    draw(now);
    if (motionOn()) wake();
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  let rebuild = 0;
  const refresh = () => { clearTimeout(rebuild); rebuild = setTimeout(() => { paint(); build(); }, 140); };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { last = performance.now(); nextDrop = last + 500; measure(); wake(); }
  }, { rootMargin: '10% 0px' }).observe(host);
  new ResizeObserver(refresh).observe(host);
  document.addEventListener('themechange', () => { paint(); wake(); });
  document.addEventListener('motionchange', () => { drops = []; specks = []; wake(); });
  document.addEventListener('langchange', refresh);
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(refresh);
  paint();
  build();
  return { refresh };
}
