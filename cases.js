export function attachCases(motionEnabled) {
  for (const project of document.querySelectorAll('details')) {
    const selector = project.querySelector('.case-language');
    const description = project.querySelector('.case-description');
    selector.hidden = false;
    selector.addEventListener('click', event => {
      const option = event.target.closest('[data-language]');
      if (!option || option.getAttribute('aria-pressed') === 'true') return;
      const startHeight = description.getBoundingClientRect().height;
      for (const animation of description.getAnimations()) animation.cancel();
      for (const button of selector.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button === option));
      }
      for (const paragraph of description.children) {
        paragraph.hidden = paragraph.lang !== option.dataset.language;
      }
      if (!motionEnabled()) return;
      description.animate([
        { height: startHeight + 'px', opacity: .5, transform: 'translateY(3px)' },
        { height: description.getBoundingClientRect().height + 'px', opacity: 1, transform: 'none' }
      ], { duration: 210, easing: 'ease-out' });
    });

    project.addEventListener('toggle', () => {
      const video = project.querySelector('video');
      if (!project.open) {
        video?.pause();
        return;
      }
      if (motionEnabled()) {
        project.querySelector('.project').animate(
          [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }],
          { duration: 250, easing: 'ease-out' }
        );
      }
    });
  }

  const gallery = document.querySelector('.colour-media');
  const colourVideo = gallery.querySelector('video');
  const shots = [...gallery.querySelectorAll('[data-shot]')];
  for (const button of shots) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') {
        colourVideo.play().catch(() => {});
        return;
      }
      for (const shot of shots) shot.setAttribute('aria-pressed', String(shot === button));
      colourVideo.removeAttribute('poster');
      colourVideo.src = './media/colour-' + button.dataset.shot + '.mp4';
      colourVideo.setAttribute('aria-label', 'Colour of Mind, shot ' + button.dataset.shot);
      colourVideo.play().catch(() => {});
    });
  }
  const colourProject = gallery.closest('details');
  colourProject.addEventListener('toggle', () => {
    if (colourProject.open && motionEnabled()) colourVideo.play().catch(() => {});
  });

  document.addEventListener('motionchange', () => {
    if (!motionEnabled()) colourVideo.pause();
  });
  attachWaveform(motionEnabled);
}

function attachWaveform(motionEnabled) {
  const figure = document.querySelector('.avito-media');
  const video = figure.querySelector('video');
  const project = figure.closest('details');
  const wave = project.querySelector('.audio-wave');
  const status = figure.querySelector('.player-state');
  let values, frame = 0, lastColumn = -1, peak = 1;
  let lastDraw = 0;
  let columns = 0;

  function draw() {
    if (!values) return;
    const cursor = Math.round(video.currentTime * 50);
    if (cursor === lastColumn) return;
    lastColumn = cursor;
    const centre = Math.floor(columns / 2);
    const fragment = document.createDocumentFragment();
    for (let row = -3; row <= 3; row++) {
      let left = '', right = '', atCursor = '';
      for (let col = 0; col < columns; col++) {
        const value = values[cursor + (col - centre) * 3] || 0;
        const level = Math.sqrt(value / peak) * 3.8;
        const distance = Math.abs(row);
        const signal = level > distance + .7 ? (distance === 0 ? 'o' : '+') : level > distance ? '.' : ' ';
        if (col < centre) left += signal;
        else if (col > centre) right += signal;
        else atCursor = signal.trim() || '·';
      }
      const playhead = document.createElement('b');
      playhead.textContent = atCursor;
      fragment.append(left, playhead, right, '\n');
    }
    wave.replaceChildren(fragment);
  }

  function animate(now) {
    if (now - lastDraw > 49) {
      draw();
      lastDraw = now;
    }
    frame = video.paused || !motionEnabled() ? 0 : requestAnimationFrame(animate);
  }

  function fit() {
    if (!wave.clientWidth) return;
    const charWidth = parseFloat(getComputedStyle(wave).fontSize) * .64;
    columns = Math.min(90, Math.floor(wave.clientWidth / charWidth));
    lastColumn = -1;
    draw();
  }
  new ResizeObserver(fit).observe(wave);
  project.addEventListener('toggle', async () => {
    if (!project.open || values) return;
    video.preload = 'auto';
    try {
      const response = await fetch('./media/avito-wave.json?v=2');
      if (!response.ok) throw new Error('Waveform unavailable');
      values = await response.json();
      peak = Math.max(1, ...values);
      fit();
    } catch {
      wave.hidden = true;
    }
  }, { once: true });
  document.addEventListener('motionchange', () => {
    if (motionEnabled() && !video.paused && !frame) frame = requestAnimationFrame(animate);
  });
  video.addEventListener('play', () => {
    if (!frame && motionEnabled()) frame = requestAnimationFrame(animate);
  });
  video.addEventListener('waiting', () => { if (!video.paused) status.textContent = 'Buffering video'; });
  for (const event of ['playing', 'pause', 'ended']) {
    video.addEventListener(event, () => { status.textContent = ''; });
  }
  video.addEventListener('error', () => { status.textContent = 'Playback unavailable'; });
  video.addEventListener('seeked', draw);
  video.addEventListener('pause', draw);
}
