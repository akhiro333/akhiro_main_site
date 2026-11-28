// Two views of a stereo signal: its phase portrait and a pair of sampled ribbons.
export function score(motionOn) {
  const plots = [...document.querySelectorAll('.scope canvas, .splice canvas')].map(canvas => ({
    canvas, ctx: canvas.getContext('2d'), visible: false, width: 0, height: 0,
    x: .5, targetX: .5, pressure: 0, targetPressure: 0
  })).filter(plot => plot.ctx);
  let frame = 0, previous = 0, phase = 0;
  let ink, accent;
  const colors = () => {
    const style = getComputedStyle(document.documentElement);
    ink = style.getPropertyValue('--ink').trim();
    accent = style.getPropertyValue('--accent').trim();
  };

  function portrait({ ctx, width: w, height: h, pressure, x }, t) {
    const size = Math.min(w * .44, h * .45);
    const turn = .49 + .14 * Math.sin(t * .46) + pressure * (x - .5) * .65;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-.32);
    ctx.lineWidth = Math.max(.76, size / 124);
    ctx.strokeStyle = ink;
    // The bundle pinches at its crossings and fans out toward the lobes.
    for (let row = 0; row < 31; row++) {
      const depth = row / 30 - .5;
      ctx.beginPath();
      for (let i = 0; i <= 136; i++) {
        const theta = Math.PI * 2 * i / 136;
        const u = size * (.92 * Math.sin(theta) + depth * .43 * Math.cos(2 * theta));
        const v = size * (.58 * Math.sin(2 * theta + turn + depth * .75) + depth * .63 * Math.cos(theta + t * .17));
        if (i === 0) ctx.moveTo(u, v); else ctx.lineTo(u, v);
      }
      ctx.closePath(); ctx.stroke();
    }
    ctx.fillStyle = accent;
    const head = t * .34;
    ctx.fillRect(size * .92 * Math.sin(head) - 3, size * .58 * Math.sin(2 * head + turn) - 3, 7, 7);
    ctx.restore();
  }

  function ribbon({ ctx, width: w, height: h, x, pressure }, t) {
    const step = w < 600 ? 10 : 13;
    const span = Math.min(160, w * .25);
    ctx.font = (w < 600 ? '9px' : '11px') + ' Departure, monospace';
    ctx.textAlign = 'center';
    for (let px = step / 2; px < w; px += step) {
      const u = px / w;
      const distance = (px - x * w) / span;
      const envelope = Math.exp(-distance * distance * 1.5);
      const carrier = Math.sin(2 * Math.PI * (u * 1.65 - t * .038));
      for (let row = -2; row <= 2; row++) {
        const y = h * .49 + carrier * h * .20 + row * (4 + 2.5 * (1 + Math.cos(u * 9 - t * .34)))
          + pressure * envelope * (Math.sin(distance * 3.3 - t * 1.6) * 14 + row * 2.3);
        ctx.fillStyle = row === 0 && (envelope * pressure > .55 || (u > .69 && u < .73)) ? accent : ink;
        ctx.fillText(row === 0 ? '+' : Math.abs(row) === 1 ? ':' : '·', px, y);
      }
    }
  }
  function render(now) {
    frame = 0;
    if (document.hidden) return;
    const dt = Math.min((now - previous) / 1000, .06);
    if (motionOn() && previous && dt < .031) { schedule(); return; }
    previous = now;
    if (motionOn()) phase += dt;
    let active = false;
    for (const plot of plots) {
      if (!plot.visible || !plot.width) continue;
      active = true;
      const mix = 1 - Math.exp(-dt * 7);
      plot.x += (plot.targetX - plot.x) * mix;
      plot.pressure += (plot.targetPressure - plot.pressure) * mix;
      plot.ctx.clearRect(0, 0, plot.width, plot.height);
      if (plot.canvas.parentElement.classList.contains('scope')) portrait(plot, phase);
      else ribbon(plot, phase);
    }
    if (active && motionOn()) schedule();
  }
  function schedule() { if (!frame && !document.hidden) frame = requestAnimationFrame(render); }
  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) plots.find(p => p.canvas === entry.target).visible = entry.isIntersecting;
    schedule();
  });
  const resize = new ResizeObserver(entries => {
    for (const entry of entries) {
      const plot = plots.find(p => p.canvas === entry.target);
      const { width, height } = entry.contentRect;
      plot.width = width; plot.height = height;
      const dpr = Math.min(devicePixelRatio, 2);
      plot.canvas.width = Math.round(width * dpr); plot.canvas.height = Math.round(height * dpr);
      plot.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    schedule();
  });
  for (const plot of plots) {
    const { canvas } = plot;
    intersection.observe(canvas); resize.observe(canvas);
    const aim = event => {
      if (!motionOn()) return;
      const box = canvas.getBoundingClientRect();
      plot.targetX = Math.min(1, Math.max(0,(event.clientX - box.left) / box.width));
      plot.targetPressure = 1;
      schedule();
    };
    canvas.addEventListener('pointermove', aim, { passive: true });
    canvas.addEventListener('pointerdown', aim, { passive: true });
    for (const type of ['pointerleave','pointercancel','pointerup'])
      canvas.addEventListener(type, () => { plot.targetPressure = 0; });
  }
  colors();
  document.addEventListener('themechange', () => { colors(); schedule(); });
  document.addEventListener('motionchange', schedule);
  document.addEventListener('visibilitychange', schedule);
  document.fonts.ready.then(schedule);
}
