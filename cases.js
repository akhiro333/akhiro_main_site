export function attachCases(motionEnabled) {
  for (const selector of document.querySelectorAll('.case-language')) {
    const copy = document.getElementById(selector.querySelector('button').getAttribute('aria-controls'));
    selector.hidden = false;
    selector.addEventListener('click', event => {
      const option = event.target.closest('[data-language]');
      if (!option || option.getAttribute('aria-pressed') === 'true') return;
      const height = copy.offsetHeight;
      for (const animation of copy.getAnimations()) animation.cancel();
      for (const button of selector.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button === option));
      for (const p of copy.children) p.hidden = p.lang !== option.dataset.language;
      if (motionEnabled()) copy.animate([{ height: height + 'px', opacity: .45 }, { height: copy.offsetHeight + 'px', opacity: 1 }], { duration: 220, easing: 'ease-out' });
    });
  }

  for (const project of document.querySelectorAll('details')) {
    const video = project.querySelector('video');
    const prepare = () => {
      if (!video?.dataset.src) return;
      video.poster = video.dataset.poster;
      video.preload = 'auto';
      video.src = video.dataset.src;
      delete video.dataset.src;
    };
    const opened = () => {
      if (!project.open) {
        video?.pause();
        return;
      }
      prepare();
      if (!motionEnabled()) return;
      if (video?.loop) video.play().catch(() => {});
      project.querySelector('.project').animate(
        [{ opacity: .3, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
        { duration: 290, easing: 'ease-out' }
      );
    };
    project.addEventListener('toggle', opened);
    if (project.open) opened();

    const state = project.querySelector('.player-state');
    if (state) {
      const waiting = () => { if (!video.paused) state.textContent = 'Buffering'; };
      video.addEventListener('waiting', waiting);
      video.addEventListener('stalled', waiting);
      for (const type of ['playing', 'pause', 'ended']) video.addEventListener(type, () => { state.textContent = ''; });
      video.addEventListener('error', () => { state.textContent = 'Use the MP4 link to open the clip'; });
    }
    const choices = [...project.querySelectorAll('[data-clip]')];
    for (const button of choices) button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') !== 'true') {
        for (const item of choices) item.setAttribute('aria-pressed', String(item === button));
        const clip = button.dataset.clip;
        video.poster = './media/v4/' + clip + '.webp';
        video.src = './media/v4/' + clip + '.mp4?preview=2';
        video.setAttribute('aria-label', project.querySelector('h3').textContent + ', clip ' + button.textContent);
      }
      video.play().catch(() => {});
    });
  }

  document.addEventListener('motionchange', () => {
    if (!motionEnabled()) for (const video of document.querySelectorAll('video[loop]')) video.pause();
  });
  attachWaveform(motionEnabled);
}

function attachWaveform(motionEnabled) {
  const project = document.querySelector('#avito');
  const video = project.querySelector('video');
  const wave = project.querySelector('.audio-wave');
  let values, loading = false, frame = 0, lastIndex = -1, peak = 1;
  let columns = 0, lastDraw = 0;

  function draw() {
    if (!values) return;
    const cursor = Math.round(video.currentTime * 50);
    if (cursor === lastIndex) return;
    lastIndex = cursor;
    const centre = Math.floor(columns / 2);
    const fragment = document.createDocumentFragment();
    for (let row = -3; row <= 3; row++) {
      let left = '', right = '', atCursor = '';
      for (let col = 0; col < columns; col++) {
        const value = values[cursor + (col - centre) * 3] || 0;
        const level = Math.sqrt(value / peak) * 3.8;
        const distance = Math.abs(row);
        const glyph = level > distance + .7 ? (distance ? '+' : 'o') : level > distance ? '.' : ' ';
        if (col < centre) left += glyph;
        else if (col > centre) right += glyph;
        else atCursor = glyph.trim() || '·';
      }
      const playhead = document.createElement('b');
      playhead.textContent = atCursor;
      fragment.append(left, playhead, right, '\n');
    }
    wave.replaceChildren(fragment);
  }

  function fit() {
    if (!wave.clientWidth) return;
    const charWidth = parseFloat(getComputedStyle(wave).fontSize) * .64;
    columns = Math.min(90, Math.floor(wave.clientWidth / charWidth));
    lastIndex = -1;
    draw();
  }

  async function load() {
    if (!project.open || values || loading) return;
    loading = true;
    try {
      const response = await fetch('./media/v4/avito-wave.json');
      if (!response.ok) throw Error('Invalid waveform response');
      values = await response.json();
      peak = Math.max(1, ...values);
      fit();
    } catch {
      wave.hidden = true;
    } finally {
      loading = false;
    }
  }

  function tick(time) {
    if (time - lastDraw > 52) {
      draw();
      lastDraw = time;
    }
    frame = !video.paused && motionEnabled() ? requestAnimationFrame(tick) : 0;
  }

  const start = () => {
    if (!video.paused && motionEnabled() && !frame) frame = requestAnimationFrame(tick);
  };
  new ResizeObserver(fit).observe(wave);
  project.addEventListener('toggle', load);
  if (project.open) load();
  document.addEventListener('motionchange', start);
  video.addEventListener('play', start);
  for (const event of ['seeked', 'pause']) video.addEventListener(event, draw);
}
