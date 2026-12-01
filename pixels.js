// Ref 24: the page breaks into square cells, a few cells carry ink, accent or a piece of the next image,
// then the cells clear in another random order. Used for opening and closing cases and for the first load.

const clamp = n => Math.min(1, Math.max(0, n));

function shuffled(count, seed) {
  const order = Array.from({ length: count }, (_, i) => i);
  let s = seed || 1;
  for (let i = count - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function pixelLayer() {
  const canvas = document.createElement('canvas');
  canvas.className = 'pixel-layer';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  let job = 0;

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  function colors() {
    const css = getComputedStyle(document.documentElement);
    return {
      paper: css.getPropertyValue('--paper').trim(),
      ink: css.getPropertyValue('--ink').trim(),
      accent: css.getPropertyValue('--accent').trim()
    };
  }

  // A small copy of the image, so each cell can be filled with its own coarse pixel.
  function sampler(image) {
    if (!image?.naturalWidth) return null;
    const probe = document.createElement('canvas');
    probe.width = 48; probe.height = 27;
    const p = probe.getContext('2d', { willReadFrequently: true });
    p.drawImage(image, 0, 0, 48, 27);
    const { data } = p.getImageData(0, 0, 48, 27);
    return (u, v) => {
      const x = Math.min(47, Math.floor(u * 48)), y = Math.min(26, Math.floor(v * 27));
      const i = (y * 48 + x) * 4;
      return `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
    };
  }

  // cover(): cells fill the screen. reveal(): cells clear away. swap(): both, with a callback in between.
  function run({ mode, image, duration = 360, cell }) {
    const id = ++job;
    size();
    canvas.style.display = 'block';
    const { paper, ink, accent } = colors();
    const side = cell || Math.max(26, Math.round(Math.min(innerWidth, innerHeight) / 11));
    const cols = Math.ceil(innerWidth / side), rows = Math.ceil(innerHeight / side);
    const total = cols * rows;
    const order = shuffled(total, (Date.now() % 9973) + 7);
    const rank = new Array(total);
    order.forEach((cellIndex, position) => { rank[cellIndex] = position / total; });
    const tint = sampler(image);
    const start = performance.now();

    return new Promise(resolve => {
      function frame(now) {
        if (id !== job) { resolve(false); return; }
        const t = clamp((now - start) / duration);
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        for (let i = 0; i < total; i++) {
          const r = rank[i];
          // Cells get a short life: a coloured flash first, then the paper.
          const local = mode === 'cover' ? (t * 1.25 - r * .95) : (t * 1.25 - r * .95);
          const visible = mode === 'cover' ? local > 0 : local <= 0;
          if (!visible) continue;
          const x = (i % cols) * side, y = Math.floor(i / cols) * side;
          const flash = mode === 'cover' ? local < .16 : local > -.12;
          const pick = (i * 7919) % 100;
          if (flash && pick < 9) ctx.fillStyle = ink;
          else if (flash && pick < 13) ctx.fillStyle = accent;
          else if (tint && pick < 40 && (mode === 'cover' ? local < .5 : local > -.4)) ctx.fillStyle = tint((x + side / 2) / innerWidth, (y + side / 2) / innerHeight);
          else ctx.fillStyle = paper;
          ctx.fillRect(x, y, side + .5, side + .5);
        }
        if (t < 1) requestAnimationFrame(frame);
        else {
          if (mode === 'reveal') { ctx.clearRect(0, 0, innerWidth, innerHeight); canvas.style.display = 'none'; }
          resolve(true);
        }
      }
      requestAnimationFrame(frame);
    });
  }

  return {
    async swap(change, { image, motion = true } = {}) {
      if (!motion) { change(); return; }
      await run({ mode: 'cover', image, duration: 330 });
      change();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await run({ mode: 'reveal', image, duration: 420 });
    },
    cover(options = {}) { return run({ mode: 'cover', duration: 300, ...options }); },
    reveal(options = {}) { return run({ mode: 'reveal', duration: 520, ...options }); },
    cancel() { job++; ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.display = 'none'; }
  };
}

// A small canvas that changes picture through coarse pixel steps (hero slots, b-side tiles).
export function pixelFrame(canvas) {
  const ctx = canvas.getContext('2d');
  let current, job = 0;

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return [w, h];
  }

  // Draw the image as `cells` blocks across, cropped like object-fit: cover.
  function paint(image, cells) {
    const [w, h] = fit();
    ctx.clearRect(0, 0, w, h);
    if (!image) return;
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / scale, sh = h / scale;
    const sx = (image.naturalWidth - sw) / 2, sy = (image.naturalHeight - sh) / 2;
    if (!cells) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
      return;
    }
    const cw = Math.max(1, cells), ch = Math.max(1, Math.round(cells * h / w));
    const small = paint.buffer ||= document.createElement('canvas');
    small.width = cw; small.height = ch;
    const s = small.getContext('2d');
    s.imageSmoothingEnabled = true;
    s.drawImage(image, sx, sy, sw, sh, 0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, cw, ch, 0, 0, w, h);
  }

  function load(src) {
    return new Promise(resolve => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  return {
    async show(src, motion) {
      const id = ++job;
      const next = await load(src);
      if (id !== job || !next) return;
      if (!motion || !current) { current = next; paint(current); return; }
      const down = [14, 7, 4], up = [4, 8, 16, 0];
      for (const cells of down) { if (id !== job) return; paint(current, cells); await new Promise(r => setTimeout(r, 55)); }
      current = next;
      for (const cells of up) { if (id !== job) return; paint(current, cells); await new Promise(r => setTimeout(r, 60)); }
    },
    redraw() { if (current) paint(current); }
  };
}
