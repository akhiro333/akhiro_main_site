// The move between the portfolio and the Slub page: a coloured panel slides over the screen,
// the next page loads under it, and the panel slides on and away in the same direction.
// The leaving page calls wipeTo(); the arriving page calls wipeIn().
// Each page also carries a two-line inline script in <head> that paints the panel before first paint
// (see HOLD below), so the new page never flashes in uncovered.

const KEY = 'folio-wipe';
const EASE = 'cubic-bezier(.7, 0, .2, 1)';
const CSS = `
.wipe { position: fixed; inset: 0; z-index: 90; display: grid; place-items: center; overflow: hidden; pointer-events: none; will-change: transform; }
.wipe b { font: 640 clamp(90px, 30vw, 520px)/.8 "Folio Sans", "Helvetica Neue", Arial, sans-serif; letter-spacing: -.075em; padding-right: .06em; white-space: nowrap; }
`;

// For the <head> of a page that can be arrived at through a wipe:
// <script>try{var w=JSON.parse(sessionStorage.getItem('folio-wipe'));if(w){var s=document.createElement('style');s.id='wipe-hold';s.textContent='html::before{content:"";position:fixed;inset:0;z-index:90;background:'+w.colour+'}';document.head.appendChild(s)}}catch(e){}</script>

function panel({ colour, ink, label }) {
  if (!document.getElementById('wipe-css')) {
    const style = document.createElement('style');
    style.id = 'wipe-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const el = document.createElement('div');
  el.className = 'wipe';
  el.setAttribute('aria-hidden', 'true');
  el.style.background = colour;
  el.style.color = ink;
  if (label) { const b = document.createElement('b'); b.textContent = label; el.append(b); }
  document.body.append(el);
  return el;
}

// dir: 1 — the panel comes up from below and leaves through the top; -1 — the other way round.
export function wipeTo(url, { colour = '#ff005e', ink = '#000', label = '', dir = 1, motion = true } = {}) {
  if (!motion) { location.assign(url); return; }
  const state = { colour, ink, label, dir };
  const el = panel(state);
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  const run = el.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }], { duration: 620, easing: EASE, fill: 'both' });
  if (label) el.firstChild.animate([{ transform: `translateY(${dir * 40}%)` }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.2, .72, .2, 1)', fill: 'both' });
  run.finished.then(() => location.assign(url)).catch(() => location.assign(url));
}

// Returns true when the page was entered through a wipe.
export function wipeIn({ motion = true, onStart } = {}) {
  // The address may carry a cache-busting query (?v=…); it is not part of the address people see.
  if (/^\?v=\d+$/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
  // A page restored from the back-forward cache still holds the panel it left through.
  addEventListener('pageshow', e => { if (e.persisted) for (const old of document.querySelectorAll('.wipe')) old.remove(); });
  let state = null;
  try { state = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch {}
  const hold = document.getElementById('wipe-hold');
  if (!state) { hold?.remove(); return false; }
  const el = panel(state);
  hold?.remove();
  onStart?.();
  if (!motion) { el.remove(); return true; }
  const away = () => {
    const run = el.animate([{ transform: 'none' }, { transform: `translateY(${-state.dir * 100}%)` }], { duration: 760, delay: 120, easing: EASE, fill: 'both' });
    if (state.label) el.firstChild.animate([{ transform: 'none' }, { transform: `translateY(${state.dir * 45}%)` }], { duration: 760, delay: 120, easing: EASE, fill: 'both' });
    run.finished.finally(() => el.remove());
  };
  // Wait for type and first layout, but never keep the panel up for long.
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 500))]).then(() => requestAnimationFrame(away));
  return true;
}
