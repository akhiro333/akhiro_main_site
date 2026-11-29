function posterFor(source,video) {
  const path = video.clientWidth * (devicePixelRatio || 1) > 760
    ? source.dataset.posterLarge : source.dataset.poster;
  return new URL(path,document.baseURI).href;
}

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

  const cases = new Map();
  for (const project of document.querySelectorAll('.work-item')) {
    const video = project.querySelector('video');
    const state = project.querySelector('.player-state');
    if (state) {
      const waiting = () => { if (!video.paused) state.textContent = 'Buffering'; };
      video.addEventListener('waiting', waiting);
      video.addEventListener('stalled', waiting);
      for (const type of ['playing', 'pause', 'ended']) video.addEventListener(type, () => { state.textContent = ''; });
      video.addEventListener('error', () => { state.textContent = 'Use the MP4 link to open the clip'; });
    }
    const choices = [...project.querySelectorAll('[data-clip]')];
    function select(button, play) {
      const clip = button.dataset.clip;
      for (const item of choices) item.setAttribute('aria-pressed', String(item === button));
      const src = new URL('./media/v5/' + clip + '.mp4',document.baseURI).href;
      const poster = posterFor(button,video);
      if (video.poster !== poster) video.poster = poster;
      if (video.src !== src) video.src = src;
      video.setAttribute('aria-label', project.querySelector('h3').textContent + ', clip ' + button.textContent);
      if (play) {
        const number = button.closest('figure').querySelector('.shot-number');
        if (number && motionEnabled()) {
          for (const animation of number.getAnimations()) animation.cancel();
          number.textContent = button.textContent;
          number.animate([{opacity:.64,transform:'translateY(4px)'},{opacity:0,transform:'translateY(0)'}],{
            duration:540,easing:'ease-out'
          });
        }
        video.play().catch(() => {});
      }
    }
    for (const button of choices) button.addEventListener('click', () => select(button,true));
    cases.set(project,open => {
      if (!open) { video?.pause(); return; }
      for (const image of project.querySelectorAll('img[data-src]')) {
        image.srcset = image.dataset.srcset;
        image.src = image.dataset.src;
        delete image.dataset.src;
        delete image.dataset.srcset;
      }
      if (video?.dataset.src) {
        video.poster = posterFor(video,video);
        video.src = video.dataset.compact && (video.clientWidth < 530 || navigator.connection?.saveData)
          ? video.dataset.compact : video.dataset.src;
        delete video.dataset.src;
      }
    });
  }

  document.addEventListener('motionchange', () => {
    if (!motionEnabled()) for (const video of document.querySelectorAll('video[loop]')) video.pause();
  });
  const waveform = attachWaveform(motionEnabled);
  return (item, open) => {
    cases.get(item)(open);
    if (item.id === 'avito' && open) waveform();
  };
}

function attachWaveform(motionEnabled) {
  const project = document.querySelector('#avito');
  if (!project) return () => {};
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
    if (values || loading) return;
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
  document.addEventListener('motionchange', start);
  video.addEventListener('play', start);
  for (const event of ['seeked', 'pause']) video.addEventListener(event, draw);
  return load;
}
