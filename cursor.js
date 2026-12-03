// The round cursor from the earlier music site: a dot that eases after the pointer,
// swells over anything clickable and tightens on press. It inverts what is under it;
// over a block marked data-cur="ink" (the pink ones) it is plain black instead.

const CSS = `
@media (hover: hover) and (pointer: fine) {
  .has-cur, .has-cur * { cursor: none !important; }
  .has-cur video, .has-cur video * { cursor: auto !important; }
  .cur { position: fixed; left: 0; top: 0; z-index: 100; pointer-events: none; mix-blend-mode: difference; will-change: transform; }
  .cur i { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border-radius: 50%; background: #fff;
    transition: transform .45s cubic-bezier(.2, .72, .2, 1), opacity .3s ease; }
  .cur.is-ink { mix-blend-mode: normal; }
  .cur.is-ink i { background: #000; }
  .cur.is-link i { transform: scale(3.2); }
  .cur.is-down i { transform: scale(.7); }
  .cur.is-link.is-down i { transform: scale(2.6); }
  .cur.is-ink.is-link i { transform: scale(3.2); background: transparent; box-shadow: inset 0 0 0 .5px #000; }
  .cur.is-gone i { opacity: 0; }
}
@media not ((hover: hover) and (pointer: fine)) { .cur { display: none; } }
`;

// ink: a selector for more surfaces where the dot should be plain black (anything pink that has no data-cur).
export function cursor(motionOn = () => true, { ink = '' } = {}) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const el = document.createElement('div');
  el.className = 'cur is-gone';
  el.setAttribute('aria-hidden', 'true');
  el.append(document.createElement('i'));
  document.body.append(el);
  document.documentElement.classList.add('has-cur');

  const clickable = 'a, button, summary, label, [role="button"], [data-cur="link"]';
  let x = -100, y = -100, tx = -100, ty = -100, on = false, frame = 0, last = 0, target = null;

  function step(now) {
    frame = 0;
    const k = motionOn() ? 1 - Math.pow(.76, Math.min(50, now - last || 16) / 16.67) : 1;
    last = now;
    x += (tx - x) * k; y += (ty - y) * k;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (Math.abs(x - tx) + Math.abs(y - ty) > .3) frame = requestAnimationFrame(step);
  }
  function read(node) {
    target = node;
    const over = node?.closest ? node : null;
    el.classList.toggle('is-link', !!over?.closest(clickable));
    el.classList.toggle('is-ink', over?.closest('[data-cur="ink"], [data-cur="paper"]')?.dataset.cur === 'ink' || !!(ink && over?.closest(ink)));
    el.classList.toggle('is-gone', !!over?.closest('video'));
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX; ty = e.clientY;
    if (!on) { x = tx; y = ty; on = true; }
    if (target !== e.target) read(e.target); else el.classList.toggle('is-gone', !!e.target.closest?.('video'));
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  }, { passive: true });
  const hide = () => { el.classList.add('is-gone'); on = false; target = null; };
  document.documentElement.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);
  addEventListener('pointerdown', () => el.classList.add('is-down'));
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => el.classList.remove('is-down'));
  // The page under a resting cursor can change (a sheet opens, a section scrolls in).
  addEventListener('scroll', () => { if (on) read(document.elementFromPoint(tx, ty)); }, { passive: true });
}
