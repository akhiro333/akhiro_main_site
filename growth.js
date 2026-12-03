// ASCII that grows on the page like mould and vines.
// Mould colonies hug the edges of a block, on both sides of the edge. Vines leave the edges and the
// ends of words, curl and end in buds. Growth follows the scroll: the further the block is into the
// screen, the more has grown. The cursor (or a finger) scatters the glyphs; each one sits on a spring
// and swims back. A click plants a new sprout.
// A grown vine is never quite still: a pink pulse runs from its root to its tip now and then,
// a stretch of it slips sideways for a few frames and scrambles, the buds keep changing glyph.

const RAMP = '.,:;~=+*#%@';
const EXTRA = '-/|\\o\'`<>01';
const SET = RAMP + EXTRA;
const G = ch => SET.indexOf(ch);
const PULSE = G('+');
const FLICK = [...'01<>/\\|#'].map(G);
const BUDS = [...'@o*@+o'].map(G);

const clamp = n => Math.min(1, Math.max(0, n));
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

export function growth(host, options = {}) {
  const {
    motionOn = () => true,
    bleed = 0,                 // how far past the block's top and bottom the growth may reach, px
    edges = ['top', 'bottom'], // which edges carry mould
    depth = 110,               // mould depth, px
    vines = 5,                 // vines per edge
    inside = '#fff',           // glyph colour over the block
    outside = null,            // glyph colour outside it (null: the page ink)
    seed = 7,
    plant = true,
    alive = false,             // grown vines keep pulsing and glitching
    shape = null,              // (side, t) => 0..1: how much mould a stretch of an edge carries, t along the edge
    progress = (rect, vh) => (vh - rect.top) / (vh * .85 + rect.height * .3)
  } = options;

  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'growth';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const atlas = document.createElement('canvas');
  const pen = atlas.getContext('2d');
  const CW = 8, CH = 12, TILE = 14;
  let cells = [], bursts = [], stems = [], W = 0, H = 0, B = 0, Bb = 0, tile = TILE, dpi = 1;
  let grown = 0, goal = 0, raf = 0, last = 0, visible = false, moving = false, calm = false;
  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, at: -1e4 };

  function paint() {
    const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#000';
    const accent = getComputedStyle(root).getPropertyValue('--accent').trim() || '#ff005e';
    dpi = Math.min(devicePixelRatio || 1, 2);
    tile = Math.ceil(TILE * dpi);
    atlas.width = tile * SET.length;
    atlas.height = tile * 3;
    // The mono is a pixel face: its glyphs are set on whole device pixels, or every stroke comes out half as bright.
    pen.textBaseline = 'alphabetic';
    pen.textAlign = 'left';
    pen.font = `${11 * dpi}px "Folio Mono", monospace`;
    const inset = Math.round((tile - pen.measureText('M').width) / 2), drop = Math.round(tile / 2 + 3.5 * dpi);
    [inside, outside || ink, accent].forEach((colour, row) => {
      pen.fillStyle = colour;
      [...SET].forEach((ch, i) => pen.fillText(ch, i * tile + inset, row * tile + drop));
    });
  }

  function build() {
    const box = host.getBoundingClientRect();
    W = Math.round(box.width); H = Math.round(box.height);
    B = typeof bleed === 'function' ? bleed() : bleed;
    Bb = edges.includes('bottom') ? B : 0;
    if (!W || !H) return;
    canvas.style.top = -B + 'px';
    canvas.style.height = H + B + Bb + 'px';
    canvas.width = Math.round(W * dpi);
    canvas.height = Math.round((H + B + Bb) * dpi);
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);

    const rand = mulberry(seed * 7919 + Math.round(W / 40));
    const lattice = Array.from({ length: 512 }, rand);
    const noise = x => { const i = Math.floor(x), f = x - i; return lattice[i & 511] + (lattice[(i + 1) & 511] - lattice[i & 511]) * smooth(f); };
    const fbm = x => noise(x) * .6 + noise(x * 2.3 + 40) * .28 + noise(x * 5.1 + 90) * .12;

    // Words stay readable: nothing grows on top of a line of text.
    const keep = [];
    const range = document.createRange();
    // (the glyph a vine sprouts from is not kept clear, or the vine could not leave it)
    const roots = [...host.querySelectorAll('[data-sprout]')].map(node => node.getBoundingClientRect());
    for (const node of host.querySelectorAll('[data-keep]')) {
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 2 && !roots.some(o => Math.abs(o.left - r.left) < 2 && Math.abs(o.right - r.right) < 2)) keep.push([r.left - box.left - 14, r.top - box.top + r.height * .1 - 10, r.right - box.left + 14, r.bottom - box.top - r.height * .08 + 10]);
    }
    const kept = (x, y) => keep.some(k => x > k[0] && x < k[2] && y > k[1] && y < k[3]);

    const map = new Map();
    stems = [];
    const put = (x, y, glyph, birth, kind, stem = -1, at = 0) => {
      const c = Math.round(x / CW), r = Math.round(y / CH);
      const px = c * CW, py = r * CH;
      if (px < 0 || px > W || py < -B || py > H + Bb || kept(px, py)) return;
      const key = r * 4096 + c;
      const old = map.get(key);
      if (old && old.kind >= kind) return;
      map.set(key, { x: px, y: py + B, g: glyph, birth: clamp(birth), kind, zone: py >= 0 && py <= H ? 0 : 1, ox: 0, oy: 0, vx: 0, vy: 0, t0: 0, stem, at });
    };

    // Mould: patchy colonies on both sides of an edge, dense at the edge and thin at the rim.
    const spans = { top: [W, 0, 1], bottom: [W, H, -1], left: [H, 0, 1], right: [H, W, -1] };
    edges.forEach((side, n) => {
      const [length, origin] = spans[side];
      const across = side === 'top' || side === 'bottom';
      const unit = across ? CW : CH, rise = across ? CH : CW;
      for (let a = 0; a <= length; a += unit) {
        const patch = smooth((fbm(a / 300 + n * 31) - .36) / .26) * (shape ? shape(side, a / length) : 1);
        if (patch <= 0) continue;
        for (const dir of [-1, 1]) {
          const reach = depth * patch * (.25 + 1.25 * fbm(a / 150 + n * 17 + dir * 5)) * (across && dir * spans[side][2] < 0 ? Math.min(1, B / depth) : 1);
          for (let d = dir > 0 ? 0 : rise; d < reach; d += rise) {
            const q = 1 - d / reach, roll = rand();
            if (roll > q ** .7 * .92) continue;
            const glyph = Math.min(RAMP.length - 1, Math.floor(q * RAMP.length * (.55 + .5 * rand())));
            const x = across ? a : origin + dir * d, y = across ? origin + dir * d : a;
            put(x, y, glyph, .03 + (d / depth) * .5 + rand() * .07, 0);
          }
        }
      }
    });

    // Vines: a walker with drifting curvature; side shoots wind into spirals and end in buds.
    const glyphFor = angle => {
      const c = Math.cos(angle), s = Math.sin(angle);
      return Math.abs(c) > .9 ? G('-') : Math.abs(s) > .9 ? G('|') : c * s > 0 ? G('\\') : G('/');
    };
    const vine = (x, y, angle, length, birth, span, level, curl) => {
      let k = (rand() - .5) * .014;
      const step = 4, id = stems.length;
      stems.push({ length, birth: birth + span, pulse: -1, next: 600 + rand() * 5000, slip: 0, from: 0, to: 0, dx: 0 });
      for (let s = 0; s < length; s += step) {
        k = (k + (rand() - .5) * .0065) * .982 + curl;
        k = Math.max(-.11, Math.min(.11, k));
        angle += k * step;
        x += Math.cos(angle) * step; y += Math.sin(angle) * step;
        const at = birth + span * s / length;
        put(x, y, glyphFor(angle), at, 2, id, s);
        if (level < 2 && s > 30 && rand() < .034) {
          const turn = rand() < .5 ? 1 : -1;
          vine(x, y, angle + turn * (.5 + rand() * .7), length * (.22 + rand() * .3), at, span * .5, level + 1, turn * (.0005 + rand() * .0008));
        }
        if (rand() < .055) {
          const hand = rand() < .5 ? 1 : -1;
          put(x + Math.cos(angle + hand * 1.57) * CW, y + Math.sin(angle + hand * 1.57) * CH, G(rand() < .5 ? '\'' : '`'), at + .01, 1);
        }
      }
      put(x, y, G('@'), birth + span, 3, id, length);
      for (const [dx, dy, ch] of [[CW, 0, 'o'], [-CW, 0, 'o'], [0, CH, '*'], [0, -CH, '*']]) if (rand() < .7) put(x + dx, y + dy, G(ch), birth + span + .01, 3, id, length);
    };

    edges.forEach((side, n) => {
      const [length, origin, inward] = spans[side];
      const across = side === 'top' || side === 'bottom';
      const base = across ? Math.PI / 2 * inward : inward > 0 ? 0 : Math.PI;
      for (let i = 0; i < vines; i++) {
        let a = length * ((i + .15 + rand() * .7) / vines);
        // with a shape, vines start in the stretch of the edge where the mould is
        if (shape) for (let tries = 0; tries < 12 && shape(side, a / length) < .6; tries++) a = length * rand();
        const out = rand() < .28 && B > 60;
        const reach = out ? B * (1.2 + rand()) : Math.min(across ? H : W, 900) * (shape ? .28 + rand() * .42 : .5 + rand() * .9);
        vine(across ? a : origin, across ? origin : a, (out ? base + Math.PI : base) + (rand() - .5) * 1.3, reach, .12 + rand() * .2, .55 + rand() * .2, 0, 0);
      }
    });

    // Flourishes that leave the ends of words.
    for (const node of host.querySelectorAll('[data-sprout]')) {
      const r = node.getBoundingClientRect();
      if (!r.width) continue;
      const [corner = 'right', degrees = '-25', level = '.55'] = node.dataset.sprout.split(' ');
      const x = (corner === 'left' ? r.left - 8 : corner === 'top' ? r.left + r.width / 2 : r.right + 8) - box.left;
      const y = r.top + r.height * +level - box.top;
      const angle = +degrees * Math.PI / 180;
      vine(x, y, angle, Math.min(W, 1100) * (.24 + rand() * .2), .3, .5, 1, (rand() - .5) * .0006);
      vine(x, y, angle + (rand() < .5 ? -1 : 1) * (.5 + rand() * .5), Math.min(W, 1100) * (.1 + rand() * .1), .38, .4, 1, (rand() < .5 ? 1 : -1) * .001);
    }

    cells = [...map.values()];
    bursts = [];
    scroll();
  }

  // A click plants a sprout: a few shoots that unwind from the point over a second or so.
  function sow(x, y) {
    const rand = mulberry((x * 131 + y * 17) | 0);
    const t0 = performance.now();
    const fresh = [];
    const put = (px, py, glyph, rel, kind) => {
      const cx = Math.round(px / CW) * CW, cy = Math.round(py / CH) * CH;
      if (cx < 0 || cx > W || cy < -B || cy > H + B) return;
      fresh.push({ x: cx, y: cy + B, g: glyph, birth: rel, kind, zone: cy >= 0 && cy <= H ? 0 : 1, ox: 0, oy: 0, vx: 0, vy: 0, t0, stem: -1, at: 0 });
    };
    const shoots = 4 + ((rand() * 3) | 0), spin = rand() * 6.28;
    for (let n = 0; n < shoots; n++) {
      let angle = spin + n / shoots * 6.28 + (rand() - .5) * .5, px = x, py = y, k = 0;
      const length = 90 + rand() * 150, curl = (rand() < .5 ? 1 : -1) * (.0009 + rand() * .0012);
      for (let s = 0; s < length; s += 4) {
        k = Math.max(-.12, Math.min(.12, (k + (rand() - .5) * .012) * .96 + curl));
        angle += k * 4;
        px += Math.cos(angle) * 4; py += Math.sin(angle) * 4;
        const c = Math.cos(angle), si = Math.sin(angle);
        put(px, py, Math.abs(c) > .9 ? G('-') : Math.abs(si) > .9 ? G('|') : c * si > 0 ? G('\\') : G('/'), s / length * .9, 2);
      }
      put(px, py, G('@'), .93, 3);
      put(px + CW, py, G('o'), .96, 3); put(px - CW, py, G('o'), .96, 3);
      put(px, py - CH, G('*'), .98, 3); put(px, py + CH, G('*'), .98, 3);
    }
    put(x, y, G('#'), 0, 3);
    bursts.push(fresh);
    if (bursts.length > 7) { const gone = new Set(bursts.shift()); cells = cells.filter(c => !gone.has(c)); }
    cells.push(...fresh);
    wake();
  }

  function scroll() {
    const rect = host.getBoundingClientRect();
    goal = motionOn() ? clamp(progress(rect, innerHeight)) : 1;
    wake();
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    // With nothing but the idle life to draw, half the frames are enough.
    if (calm && now - last < 30) { wake(); return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const animated = motionOn();
    grown = animated ? grown + (goal - grown) * (1 - Math.exp(-dt * 5)) : goal;
    const live = animated && now - pointer.at < 140;
    const speed = Math.hypot(pointer.vx, pointer.vy);
    const R = 105, K = 62, C = 6.4;
    ctx.clearRect(0, 0, W, H + B + Bb);
    moving = false;
    const lively = alive && animated;
    if (lively) for (const stem of stems) {
      if (grown < stem.birth) continue;
      if (stem.pulse >= 0) { stem.pulse += dt * 520; if (stem.pulse > stem.length + 40) { stem.pulse = -1; stem.next = now + 1800 + Math.random() * 5200; } }
      else if (now > stem.next) stem.pulse = 0;
      if (now > stem.slip && Math.random() < dt * .22) {
        stem.slip = now + 90 + Math.random() * 150;
        stem.from = Math.random() * stem.length * .8;
        stem.to = stem.from + 40 + Math.random() * 110;
        stem.dx = (Math.random() < .5 ? -1 : 1) * CW * (1 + ((Math.random() * 2) | 0));
      }
    }
    const beat = Math.floor(now / 380);
    for (const cell of cells) {
      const age = cell.t0 ? ((now - cell.t0) / 1500 - cell.birth) / .06 : (grown - cell.birth) / .05;
      if (age <= 0) { if (cell.t0) moving = true; continue; }
      if (cell.t0 && age < 3) moving = true;
      if (live) {
        const dx = cell.x + cell.ox - pointer.x, dy = cell.y + cell.oy - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          const w = (1 - d / R) ** 2, push = (300 + speed * .9) * w * dt * 8 / (d + 6);
          cell.vx += dx * push + pointer.vx * w * dt * 5;
          cell.vy += dy * push + pointer.vy * w * dt * 5;
        }
      }
      if (cell.vx || cell.vy || cell.ox || cell.oy) {
        cell.vx += (-K * cell.ox - C * cell.vx) * dt;
        cell.vy += (-K * cell.oy - C * cell.vy) * dt;
        cell.ox += cell.vx * dt; cell.oy += cell.vy * dt;
        if (Math.abs(cell.ox) + Math.abs(cell.oy) < .08 && Math.abs(cell.vx) + Math.abs(cell.vy) < .8) cell.ox = cell.oy = cell.vx = cell.vy = 0;
        else moving = true;
      }
      const away = Math.abs(cell.ox) + Math.abs(cell.oy);
      const tip = age < 1.4 && (animated || cell.t0);
      let row = tip || away > 5 ? 2 : cell.zone, glyph = cell.g, shift = 0;
      if (lively && cell.stem >= 0 && age > 1.4) {
        const stem = stems[cell.stem];
        if (stem.pulse >= 0 && Math.abs(cell.at - stem.pulse) < 20) { row = 2; if (cell.kind === 2) glyph = PULSE; }
        if (now < stem.slip && cell.at >= stem.from && cell.at <= stem.to) { shift = stem.dx; row = 2; glyph = FLICK[(Math.random() * FLICK.length) | 0]; }
        else if (cell.kind === 3) glyph = BUDS[(beat + cell.x + cell.y) % BUDS.length];
      }
      const weight = cell.kind === 0 ? .42 + .58 * (cell.g / (RAMP.length - 1)) : 1;
      ctx.globalAlpha = row === 2 ? clamp(age * 4) : clamp(age) * weight;
      ctx.drawImage(atlas, glyph * tile, row * tile, tile, tile, cell.x + cell.ox + shift - TILE / 2, cell.y + cell.oy - TILE / 2, TILE, TILE);
    }
    ctx.globalAlpha = 1;
    calm = !(moving || live || Math.abs(goal - grown) > .0015);
    if (!calm || (lively && grown > .1)) wake();
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  function aim(x, y) {
    const rect = host.getBoundingClientRect();
    if (y < rect.top - B - 120 || y > rect.bottom + B + 120) return;
    const now = performance.now(), px = x - rect.left, py = y - rect.top + B;
    const dt = Math.max(8, now - pointer.at) / 1000;
    if (now - pointer.at < 120) {
      pointer.vx += ((px - pointer.x) / dt - pointer.vx) * .5;
      pointer.vy += ((py - pointer.y) / dt - pointer.vy) * .5;
    } else pointer.vx = pointer.vy = 0;
    pointer.x = px; pointer.y = py; pointer.at = now;
    wake();
  }

  let rebuild = 0;
  const refresh = () => { clearTimeout(rebuild); rebuild = setTimeout(() => { paint(); build(); }, 120); };

  addEventListener('scroll', () => { if (visible) scroll(); }, { passive: true });
  addEventListener('pointermove', e => { if (visible && e.pointerType !== 'touch') aim(e.clientX, e.clientY); }, { passive: true });
  addEventListener('touchmove', e => { if (visible && e.touches.length === 1) aim(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  if (plant) host.addEventListener('click', e => {
    if (!motionOn() || e.target.closest('a, button')) return;
    const rect = host.getBoundingClientRect();
    sow(e.clientX - rect.left, e.clientY - rect.top);
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { last = performance.now(); scroll(); } }, { rootMargin: '30% 0px' }).observe(host);
  new ResizeObserver(refresh).observe(host);
  document.addEventListener('themechange', () => { paint(); wake(); });
  document.addEventListener('motionchange', scroll);
  document.addEventListener('langchange', refresh);
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(refresh);
  paint();
  build();
  return { refresh };
}
