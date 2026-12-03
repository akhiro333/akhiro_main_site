// The case sheet: a separate page-like layer for one project (refs 27 and 23).
// A framed panel over the enlarged still, a grid laid across it, the title along the bottom edge,
// then the player, frames from the film and the next case.

import { works } from './data/works.js?v=32';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const pick = (pair, wide) => (Array.isArray(pair) ? (wide ? pair[1] : pair[0]) : pair);

export function caseSheet({ root, lang, t, motionOn }) {
  let current, cleanup = [];

  function waveform(video, url, pre) {
    let values, peak = 1, columns = 0, frame = 0, last = -1;
    const draw = () => {
      if (!values) return;
      const cursor = Math.round(video.currentTime * 50);
      if (cursor === last) return;
      last = cursor;
      const centre = Math.floor(columns / 2);
      const out = document.createDocumentFragment();
      for (let row = -3; row <= 3; row++) {
        let left = '', right = '', mid = '';
        for (let col = 0; col < columns; col++) {
          const value = values[cursor + (col - centre) * 2] || 0;
          const level = Math.sqrt(value / peak) * 3.8;
          const d = Math.abs(row);
          const glyph = level > d + .7 ? (d ? '+' : 'o') : level > d ? '.' : ' ';
          if (col < centre) left += glyph; else if (col > centre) right += glyph; else mid = glyph.trim() || '·';
        }
        const head = el('b', '', mid);
        out.append(left, head, right, '\n');
      }
      pre.replaceChildren(out);
    };
    const fit = () => {
      const char = parseFloat(getComputedStyle(pre).fontSize) * .6;
      columns = Math.max(20, Math.min(140, Math.floor(pre.clientWidth / char)));
      last = -1; draw();
    };
    const tick = () => { draw(); frame = !video.paused && motionOn() ? requestAnimationFrame(tick) : 0; };
    const start = () => { if (!frame && !video.paused) frame = requestAnimationFrame(tick); };
    fetch(url).then(r => r.ok ? r.json() : Promise.reject()).then(v => { values = v; peak = Math.max(1, ...v); fit(); })
      .catch(() => { pre.hidden = true; });
    const ro = new ResizeObserver(fit); ro.observe(pre);
    video.addEventListener('play', start);
    video.addEventListener('seeked', draw);
    video.addEventListener('pause', draw);
    cleanup.push(() => { ro.disconnect(); cancelAnimationFrame(frame); });
  }

  function player(work, wrap) {
    const wide = innerWidth > 900 && (devicePixelRatio || 1) * innerWidth > 1100;
    const m = work.media;
    const figure = el('figure', 'case-player' + (m.vertical ? ' is-vertical' : ''));
    const video = el('video');
    video.playsInline = true;
    video.controls = true;
    video.preload = 'metadata';
    video.poster = pick(work.poster, wide);
    if (m.ratio) video.style.aspectRatio = m.ratio;
    if (m.loop) { video.loop = true; video.muted = true; }
    video.src = m.compact && (innerWidth < 700 || navigator.connection?.saveData) ? m.compact : m.src;
    video.setAttribute('aria-label', work.title[lang()]);
    figure.append(video);
    const caption = el('figcaption', 'case-player-meta mono');
    const state = el('span', 'player-state');
    state.setAttribute('role', 'status');
    caption.append(el('span', '', m.sound ? '♪ ' + t('case.sound') : work.format), state);
    if (m.sound) {
      const save = el('a', '', t('case.save') + ' ↓');
      save.href = m.src; save.download = '';
      caption.append(save);
    }
    figure.append(caption);
    video.addEventListener('waiting', () => { if (!video.paused) state.textContent = t('case.buffering'); });
    for (const type of ['playing', 'pause', 'ended']) video.addEventListener(type, () => { state.textContent = ''; });
    video.addEventListener('error', () => { state.textContent = t('case.error'); });
    if (m.wave) {
      const panel = el('div', 'case-wave');
      const info = el('div', 'case-wave-info mono');
      info.append(el('span', '', t('case.wave')), el('span', '', work.format));
      const pre = el('pre', 'case-wave-ascii');
      pre.setAttribute('aria-hidden', 'true');
      panel.append(info, pre);
      figure.append(panel);
      waveform(video, m.wave, pre);
    }
    if (m.loop && motionOn()) video.play().catch(() => {});
    wrap.append(figure);
    cleanup.push(() => { video.pause(); video.removeAttribute('src'); video.load(); });
  }

  function clips(work, wrap) {
    const wide = innerWidth > 900;
    const m = work.media;
    const figure = el('figure', 'case-player case-clips');
    const stage = el('div', 'clip-stage');
    const number = el('span', 'clip-number', '01');
    number.setAttribute('aria-hidden', 'true');
    const video = el('video');
    Object.assign(video, { playsInline: true, controls: true, muted: true, loop: true, preload: 'metadata' });
    stage.append(video, number);
    const bar = el('figcaption', 'clip-bar mono');
    bar.append(el('span', '', m.label[lang()]));
    const group = el('div', 'clip-buttons');
    group.setAttribute('role', 'group');
    const buttons = m.clips.map((clip, i) => {
      const b = el('button', '', String(i + 1).padStart(2, '0'));
      b.type = 'button';
      b.addEventListener('click', () => select(i, true));
      group.append(b);
      return b;
    });
    bar.append(group);
    function select(i, play) {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      video.poster = pick(m.clips[i].poster, wide);
      video.src = m.clips[i].src;
      video.setAttribute('aria-label', `${work.title[lang()]}, ${m.label[lang()]} ${i + 1}`);
      number.textContent = String(i + 1).padStart(2, '0');
      if (motionOn()) number.animate([{ opacity: .9, transform: 'translateY(6px)' }, { opacity: 0, transform: 'none' }], { duration: 700, easing: 'ease-out' });
      if (play && motionOn()) video.play().catch(() => {});
    }
    select(0, true);
    figure.append(stage, bar);
    wrap.append(figure);
    cleanup.push(() => { video.pause(); video.removeAttribute('src'); video.load(); });
  }

  function images(work, wrap) {
    const grid = el('div', 'case-images' + (work.media.photos ? ' is-photos' : '') + (work.media.images.length === 1 ? ' is-single' : ''));
    work.media.images.forEach((image, i) => {
      const fig = el('figure', 'case-image');
      const img = el('img');
      img.src = image.src[0];
      img.srcset = `${image.src[0]} 720w, ${image.src[1]} 1440w`;
      img.sizes = '(max-width: 700px) 92vw, 60vw';
      img.alt = image.alt[lang()];
      img.loading = i < 2 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.width = image.w * 100; img.height = image.h * 100;
      fig.append(img, el('figcaption', 'mono', String(i + 1).padStart(2, '0') + ' / ' + image.alt[lang()]));
      grid.append(fig);
    });
    wrap.append(grid);
  }

  // The title runs along the whole bottom edge of the frame on one line (ref 27).
  function fitTitle(title) {
    const fit = () => {
      title.style.removeProperty('--fit');
      const room = title.clientWidth * .98;
      const size = parseFloat(getComputedStyle(title).fontSize);
      const next = Math.max(34, Math.min(innerWidth * .2, size * room / Math.max(1, title.scrollWidth)));
      title.style.setProperty('--fit', next.toFixed(1) + 'px');
    };
    document.fonts.ready.then(fit);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(title.parentElement);
    cleanup.push(() => ro.disconnect());
  }

  function render(work) {
    cleanup.forEach(fn => fn()); cleanup = [];
    current = work;
    const L = lang();
    const list = works.filter(w => w.side === work.side);
    const index = list.indexOf(work);
    const next = list[(index + 1) % list.length];
    const wide = innerWidth > 900;

    root.replaceChildren();
    root.dataset.side = work.side;

    const top = el('header', 'case-top mono');
    const back = el('a', 'case-back');
    back.dataset.scramble = '';
    back.append('← ', el('span', '', t('case.back')));
    back.href = work.side === 'a' ? '#work' : '#b-side';
    back.dataset.close = '';
    const count = el('span', 'case-count');
    count.append(el('b', '', String(index + 1).padStart(2, '0')), `${work.side}-side / ${String(list.length).padStart(2, '0')}`);
    const close = el('a', 'case-x');
    close.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    close.href = back.href;
    close.dataset.close = '';
    close.setAttribute('aria-label', t('case.close'));
    top.append(back, count, close);

    // Head: enlarged still behind, a white frame on top, the title along its bottom edge.
    const head = el('section', 'case-head');
    const backdrop = el('img', 'case-backdrop');
    backdrop.src = pick(work.poster, wide);
    backdrop.alt = '';
    const grid = el('div', 'case-grid');
    grid.setAttribute('aria-hidden', 'true');
    const frame = el('div', 'case-frame');
    const meta = el('dl', 'case-meta mono');
    const rows = [
      [t('case.role'), work.role[L]],
      [t('case.what'), work.kind[L]],
      ...(work.client ? [[t('case.for'), work.client]] : []),
      [t('case.format'), work.format]
    ];
    for (const [k, v] of rows) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); meta.append(d); }
    const text = el('p', 'case-text', work.text[L]);
    const still = el('div', 'case-still');
    const stillImg = el('img');
    stillImg.src = pick(work.poster, wide);
    stillImg.alt = '';
    still.append(stillImg);
    const title = el('h1', 'case-title', work.title[L]);
    title.id = 'case-title';
    frame.append(meta, text, still, title);
    // The case number, outlined, large, over the enlarged still.
    const no = el('span', 'case-no', String(index + 1).padStart(2, '0'));
    no.setAttribute('aria-hidden', 'true');
    head.append(backdrop, grid, no, frame);

    const body = el('section', 'case-body');
    if (work.media.type === 'video') player(work, body);
    else if (work.media.type === 'clips') clips(work, body);
    else images(work, body);

    if (work.frames?.length) {
      const strip = el('section', 'case-frames');
      strip.append(el('h2', 'mono case-label', t('case.frames')));
      const list = el('div', 'case-frames-grid' + (work.media.vertical ? ' is-vertical' : ''));
      work.frames.forEach((src, i) => {
        const fig = el('figure');
        const img = el('img');
        img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        fig.append(img, el('figcaption', 'mono', String(i + 1).padStart(2, '0')));
        list.append(fig);
      });
      strip.append(list);
      body.append(strip);
    }

    const foot = el('a', 'case-next');
    foot.href = '#' + next.id;
    foot.dataset.case = next.id;
    const nextThumb = el('img');
    nextThumb.src = next.thumb; nextThumb.alt = '';
    foot.append(el('span', 'mono case-label', t('case.next')), el('span', 'case-next-title', next.title[L] + ' →'), nextThumb);

    root.append(top, head, body, foot);
    root.setAttribute('aria-labelledby', 'case-title');
    root.scrollTop = 0;
    fitTitle(title);
    return backdrop;
  }

  return {
    render(id) { const work = works.find(w => w.id === id); return work ? render(work) : null; },
    rerender() { if (current && !root.hidden) render(current); },
    stop() { cleanup.forEach(fn => fn()); cleanup = []; current = undefined; },
    get current() { return current; },
    has(id) { return works.some(w => w.id === id); },
    poster(id) { const w = works.find(x => x.id === id); return w ? pick(w.poster, false) : null; }
  };
}
