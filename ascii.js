// A glowing ASCII piece, after the reference video (bloom3d.py):
// a 3D form is splatted into character cells with a depth test, dim cells take a density ramp,
// bright cells spell a message in reading order, the silhouette gets stroke glyphs,
// cells that have just switched on flicker through random glyphs and settle,
// and the frame gets a bloom: downscaled copies added back on top of the sharp layer.
// Every motion is periodic in `cycle`, so each piece is a seamless loop.

const RAMP = '.:-=+*#%@';
const GLITCH = '01<>{}[]/\\|!?$%&#*+=~^';
const SETTLE = .24;
const tau = Math.PI * 2;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const mix = (a, b, t) => a + (b - a) * t;

function rgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map(c => c + c).join('') : h;
  return full.match(/../g).map(c => parseInt(c, 16));
}
const css = ([r, g, b], k = 1) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
const blendRGB = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/* ---------- models ---------- */

// Flower: an outer and inner ring of cupped petals that open, hold and close again,
// a pistil cluster and a stem, seen almost face-on. One full turn per cycle.
export function bloom() {
  const S = 34, Wn = 26;
  const rings = [
    ...Array.from({ length: 6 }, (_, i) => ({ a: i / 6 * tau, L: 1, W: .4, bud: .16, open: 1.05, curl: .55, base: .07, tone: .55 })),
    ...Array.from({ length: 5 }, (_, i) => ({ a: (i + .5) / 5 * tau, L: .7, W: .36, bud: .06, open: .5, curl: .5, base: .05, tone: .72 }))
  ];
  const spine = new Float32Array((S + 1) * 3);
  const opening = phase => {
    // bud → open → hold with a breath → close: o(0) = o(1)
    if (phase < .08) return 0;
    if (phase < .46) return smooth((phase - .08) / .38);
    if (phase < .8) return 1 - .06 * Math.sin((phase - .46) / .34 * Math.PI);
    return 1 - smooth((phase - .8) / .2);
  };
  return {
    cycle: 14, start: .3, extent: 1.12, offsetY: .1, crease: .2, message: 'lets make cool stuff ',
    splat(phase, put, view) {
      const o = opening(phase);
      const yaw = phase * tau + view.x * .6;
      const pitch = 1.18 + view.y * .18;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const tf = (x, y, z, lum) => {
        const X = x * cy + z * sy, Z = -x * sy + z * cy;
        const Y2 = y * cp - Z * sp, Z2 = y * sp + Z * cp;
        const f = 3.4 / (3.4 - Z2);
        put(X * f, Y2 * f, Z2, lum);
      };
      for (const p of rings) {
        const ra = p.a + o * .18;
        const rx = Math.cos(ra), rz = Math.sin(ra);
        const tx = -rz, tz = rx;
        // spine: integrate the bending petal from its root
        let x = rx * p.base, y = 0, z = rz * p.base;
        const b0 = mix(p.bud, p.open, o);
        for (let i = 0; i <= S; i++) {
          const s = i / S;
          spine[i * 3] = x; spine[i * 3 + 1] = y; spine[i * 3 + 2] = z;
          const beta = b0 + p.curl * o * s * s;
          const d = p.L / S;
          x += rx * Math.sin(beta) * d; z += rz * Math.sin(beta) * d; y += Math.cos(beta) * d;
        }
        for (let i = 1; i <= S; i++) {
          const s = i / S;
          const beta = b0 + p.curl * o * s * s;
          const half = p.W * Math.pow(Math.sin(Math.PI * Math.pow(s, .78)), .7) * mix(.55, 1, o);
          const nr = Math.cos(beta), ny = -Math.sin(beta); // outward normal in the radial plane
          const light = .5 + .5 * clamp(ny * -.7 + nr * .2 + .35);
          for (let j = 0; j <= Wn; j++) {
            const w = j / Wn * 2 - 1;
            const cup = w * w * half * mix(.9, .45, o);
            const px = spine[i * 3] + tx * w * half - rx * nr * cup;
            const py = spine[i * 3 + 1] - ny * cup;
            const pz = spine[i * 3 + 2] + tz * w * half - rz * nr * cup;
            const vein = Math.abs(w) < .08 ? .25 : 0;
            const rim = Math.abs(w) > .86 || s > .93 ? .3 : 0;
            const lum = clamp(p.tone * light * (.55 + .45 * s) + vein + rim);
            tf(px, py, pz, lum);
          }
        }
      }
      // pistil
      for (let k = 0; k < 90; k++) {
        const a = k * 2.399, r = .075 * Math.sqrt(k / 90);
        tf(Math.cos(a) * r, .06 + .05 * (1 - r / .075), Math.sin(a) * r, 1);
      }
      // stem
      for (let y = 0; y >= -1.1; y -= .012) {
        const bend = Math.sin(y * 1.8) * .06;
        for (let k = 0; k < 4; k++) tf(bend + Math.cos(k * 1.57) * .018, y, Math.sin(k * 1.57) * .018, .5);
      }
    }
  };
}

/* ---------- engine ---------- */

export function asciiPiece(canvas, model, { motionOn, palette, message = model.message, size = w => Math.max(8, Math.min(13, w / 92)) } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sharp = document.createElement('canvas');
  const sctx = sharp.getContext('2d');
  const small1 = document.createElement('canvas'), small2 = document.createElement('canvas');
  const c1 = small1.getContext('2d'), c2 = small2.getContext('2d');
  const LETTERS = [...message.replace(/\s+/g, '')];
  let w = 0, h = 0, dpr = 1, font = 10, cw = 6, ch = 10, cols = 0, rows = 0;
  let depth, lum, onAt, offAt, prev, frame = 0, last = 0, clock = (model.start || 0) * model.cycle, visible = false;
  const view = { x: 0, y: 0, tx: 0, ty: 0 };
  let colors = palette();

  function resize() {
    const box = canvas.getBoundingClientRect();
    w = box.width; h = box.height;
    if (!w || !h) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [canvas, sharp]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    small1.width = Math.max(1, Math.round(w / 4)); small1.height = Math.max(1, Math.round(h / 4));
    small2.width = Math.max(1, Math.round(w / 9)); small2.height = Math.max(1, Math.round(h / 9));
    font = size(w, h);
    cw = font * .62; ch = font * 1.02;
    cols = Math.floor(w / cw); rows = Math.floor(h / ch);
    depth = new Float32Array(cols * rows);
    lum = new Float32Array(cols * rows);
    onAt = new Float32Array(cols * rows).fill(-1);
    offAt = new Float32Array(cols * rows).fill(-1e9);
    prev = new Uint8Array(cols * rows);
    paint(true);
  }

  function render(phase, time) {
    depth.fill(-1e9);
    lum.fill(0);
    const unit = Math.min(w * .5, h * .5) / model.extent;
    const ox = w / 2, oy = h / 2 + (model.offsetY || 0) * unit;
    model.splat(phase, (x, y, z, l) => {
      const c = Math.floor((ox + x * unit) / cw), r = Math.floor((oy - y * unit) / ch);
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const i = r * cols + c;
      if (z > depth[i]) { depth[i] = z; lum[i] = l; }
    }, view);
    // close one-cell pinholes left by sparse sampling, so the rim reads as a single contour
    const holes = [];
    for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
      const i = r * cols + c;
      if (depth[i] > -1e9) continue;
      let n = 0, zs = 0, ls = 0;
      for (const j of [i - 1, i + 1, i - cols, i + cols]) if (depth[j] > -1e9) { n++; zs += depth[j]; ls += lum[j]; }
      if (n >= 3) holes.push(i, zs / n, ls / n);
    }
    for (let k = 0; k < holes.length; k += 3) { depth[holes[k]] = holes[k + 1]; lum[holes[k]] = holes[k + 2]; }

    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, w, h);
    sctx.font = `${font}px "Folio Mono", ui-monospace, monospace`;
    sctx.textBaseline = 'top';
    const buckets = new Map();
    const add = (key, x, y, g) => { let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(x, y, g); };
    const filled = i => depth[i] > -1e9;
    const moving = motionOn();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!filled(i)) { if (prev[i]) offAt[i] = time; prev[i] = 0; continue; }
      // only cells that were dark for a while glitch on arrival; the moving rim stays calm
      if (!prev[i]) onAt[i] = time - offAt[i] > 1.2 ? time : -1;
      prev[i] = 1;
      const x = c * cw, y = r * ch;
      const L = c > 0 && filled(i - 1), R = c < cols - 1 && filled(i + 1);
      const U = r > 0 && filled(i - cols), D = r < rows - 1 && filled(i + cols);
      const l = lum[i];
      if (moving && time - onAt[i] < SETTLE && onAt[i] > 0) {
        add('g', x, y, GLITCH[(Math.random() * GLITCH.length) | 0]);
        continue;
      }
      if (!(L && R && U && D)) {
        const g = (!U && !L) || (!D && !R) ? '/' : (!U && !R) || (!D && !L) ? '\\' : (!L || !R) ? '|' : !U ? '-' : '_';
        add('e' + Math.min(3, (l * 4) | 0), x, y, g);
        continue;
      }
      // a step in depth inside the silhouette is a fold or the rim of a petal in front
      const dz = model.crease ?? 1e9;
      const zi = depth[i];
      const hx = Math.abs(depth[i - 1] - zi) > dz || Math.abs(depth[i + 1] - zi) > dz;
      const vy = Math.abs(depth[i - cols] - zi) > dz || Math.abs(depth[i + cols] - zi) > dz;
      if (hx || vy) { add('e' + Math.min(3, (l * 4) | 0), x, y, hx && vy ? '+' : hx ? '|' : '-'); continue; }
      if (l > .78) { add('f' + Math.min(2, ((l - .78) / .22 * 3) | 0), x, y, LETTERS[(r * cols + c) % LETTERS.length]); continue; }
      const k = Math.min(RAMP.length - 1, (l * RAMP.length) | 0);
      add('r' + Math.min(4, (l * 5) | 0), x, y, RAMP[k]);
    }
    const { base, edge, hot, glitch } = colors;
    for (const [key, list] of buckets) {
      const kind = key[0], level = +key.slice(1);
      sctx.fillStyle = kind === 'g' ? css(glitch) :
        kind === 'e' ? css(edge, .55 + level * .15) :
        kind === 'f' ? css(blendRGB(edge, hot, .35 + level * .3)) :
        css(base, .28 + level * .17);
      for (let j = 0; j < list.length; j += 3) sctx.fillText(list[j + 2], list[j], list[j + 1]);
    }

    // composite: background, sharp glyphs, then two blurred copies added on top
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sharp, 0, 0);
    c1.clearRect(0, 0, small1.width, small1.height);
    c1.imageSmoothingQuality = 'high';
    c1.drawImage(sharp, 0, 0, small1.width, small1.height);
    c2.clearRect(0, 0, small2.width, small2.height);
    c2.imageSmoothingQuality = 'high';
    c2.drawImage(small1, 0, 0, small2.width, small2.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = .75;
    ctx.drawImage(small1, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = .9;
    ctx.drawImage(small2, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function paint(force) {
    if (!cols || !rows) return;
    if (!motionOn()) { render(model.still ?? .55, 99); return; }
    if (force) render((clock % model.cycle) / model.cycle, clock);
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || !motionOn()) return;
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
    if (last && now - last < 30) { frame = requestAnimationFrame(tick); return; }
    last = now;
    clock += dt;
    const k = 1 - Math.exp(-dt * 3);
    view.x = mix(view.x, view.tx, k); view.y = mix(view.y, view.ty, k);
    render((clock % model.cycle) / model.cycle, clock);
    frame = requestAnimationFrame(tick);
  }
  const start = () => { if (!frame && visible && motionOn() && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { start(); paint(true); } }, { rootMargin: '80px' }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  const host = canvas.closest('section') || canvas;
  host.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const b = host.getBoundingClientRect();
    view.tx = ((e.clientX - b.left) / b.width - .5) * 2;
    view.ty = ((e.clientY - b.top) / b.height - .5) * 2;
  }, { passive: true });
  host.addEventListener('pointerleave', () => { view.tx = 0; view.ty = 0; });
  for (const ev of ['motionchange', 'visibilitychange']) document.addEventListener(ev, () => { start(); paint(true); });
  document.addEventListener('themechange', () => { colors = palette(); paint(true); });
  document.fonts?.ready.then(() => paint(true));
  resize();
}

export const glowPalette = (overrides = {}) => () => {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff005e';
  return { bg: '#000', base: rgb('#f1e9ee'), edge: rgb(accent), hot: rgb('#ffffff'), glitch: rgb('#ffffff'), ...overrides };
};
