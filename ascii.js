// Glowing ASCII pieces, after the reference videos (butterfly.py, bloom3d.py):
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

// Butterfly: two wings (upper and lower lobe) with veins, eyespots and a dotted margin,
// a thin body and curled antennae. Wings flap around the body axis.
export function butterfly() {
  const wing = [];
  const lobes = [
    { cx: .52, cy: .34, rx: .56, ry: .44, rot: -.42 },
    { cx: .38, cy: -.36, rx: .38, ry: .33, rot: .5 }
  ];
  const inLobe = (u, v, l) => {
    const c = Math.cos(l.rot), s = Math.sin(l.rot);
    const x = (u - l.cx) * c + (v - l.cy) * s, y = -(u - l.cx) * s + (v - l.cy) * c;
    return 1 - Math.hypot(x / l.rx, y / l.ry);
  };
  const veins = [.95, .62, .3, -.05, -.42, -.78].map(a => [Math.cos(a), Math.sin(a)]);
  for (let u = .02; u <= 1.1; u += .0105) for (let v = -.78; v <= .86; v += .0105) {
    // scalloped edge: the margin breathes a little along the angle from the root
    const a = Math.atan2(v, u);
    const scallop = Math.sin(a * 11) * .018;
    const f = Math.max(inLobe(u, v, lobes[0]), inLobe(u, v, lobes[1])) + scallop;
    if (f <= 0) continue;
    let pat = .5 + .18 * Math.sin(u * 7 + v * 5);
    for (const [vx, vy] of veins) {
      const along = u * vx + v * vy;
      if (along < 0) continue;
      const off = Math.abs(u * vy - v * vx);
      if (off < .014) pat = Math.max(pat, .95 - along * .2);
    }
    const eye = Math.hypot(u - .62, v - .44);
    if (eye < .13) pat = eye < .05 ? 1 : eye > .1 ? .95 : .22;
    const spot = Math.hypot(u - .44, v + .42);
    if (spot < .07) pat = .98;
    if (f < .1) pat = (Math.round(a * 30) % 2) ? 1 : .25; // dotted margin
    wing.push(u, v, pat);
  }
  const W = new Float32Array(wing);

  return {
    cycle: 9.6, extent: 1.75, message: 'akhiro sound motion ',
    splat(phase, put, view) {
      const flaps = 6;
      const beat = .5 + .5 * Math.sin(phase * tau * flaps);
      const phi = mix(.06, .98, Math.pow(beat, 1.5)); // wing angle
      const yaw = Math.sin(phase * tau) * .3 + view.x * .35;
      const pitch = -.22 + Math.sin(phase * tau * 2) * .06 + view.y * .2;
      const roll = Math.sin(phase * tau + 1.2) * .12;
      const bob = Math.sin(phase * tau * flaps - 1.1) * .045;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      const L = [-.35, .55, .76];
      const tf = (x, y, z, lum) => {
        // roll (z), yaw (y), pitch (x)
        let X = x * cr - y * sr, Y = x * sr + y * cr, Z = z;
        let X2 = X * cy + Z * sy, Z2 = -X * sy + Z * cy;
        let Y3 = Y * cp - Z2 * sp, Z3 = Y * sp + Z2 * cp;
        const f = 3 / (3 - Z3);
        put(X2 * f, (Y3 + bob) * f, Z3, lum);
      };
      for (const side of [-1, 1]) {
        const c = Math.cos(phi), s = Math.sin(phi);
        // two-sided lambert on the wing plane
        const nx = -side * s, nz = c;
        const shade = .32 + .68 * Math.abs(nx * L[0] + nz * L[2]);
        for (let i = 0; i < W.length; i += 3) {
          const u = W[i], v = W[i + 1];
          tf(side * u * c, v, u * s, W[i + 2] * shade);
        }
      }
      for (let y = -.42; y <= .44; y += .012) {
        const r = y > .3 ? .05 : .03 + .012 * Math.cos(y * 9);
        for (let k = 0; k < 6; k++) tf(Math.cos(k) * r, y, Math.sin(k) * r + .02, .9);
      }
      for (const side of [-1, 1]) for (let t = 0; t <= 1; t += .02) {
        const curl = t > .82 ? (t - .82) * 1.4 : 0;
        tf(side * (.03 + t * .2 + curl * .2), .44 + t * .4 - curl * .25, .04 + t * .06, .85);
      }
    }
  };
}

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
