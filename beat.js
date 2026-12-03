// The study in the B-side: a sixteen-step beat set in type. The playhead always runs; cells can be
// switched on and off; "random" deals a new pattern. Sound is off until the visitor asks for it,
// then four small synthesised drums play in time with the grid.

const ROWS = [
  ['kick', 'x.....x...x.....'],
  ['snare', '....x.......x...'],
  ['hat', 'x.x.x.xxx.x.x.x.'],
  ['perc', '...x.....x.....x']
];
const STEPS = 16, BPM = 86;

export function beat(host, { motionOn = () => true, context = () => null, label = key => key } = {}) {
  const grid = host.querySelector('.beat-grid');
  const count = host.querySelector('.beat-step');
  const playButton = host.querySelector('.beat-sound');
  const pattern = ROWS.map(([, steps]) => [...steps].map(ch => ch === 'x'));
  const cells = [];
  ROWS.forEach(([name], r) => {
    const row = document.createElement('div');
    row.className = 'beat-row';
    const tag = document.createElement('span');
    tag.className = 'beat-name mono';
    tag.textContent = name;
    row.append(tag);
    cells.push(Array.from({ length: STEPS }, (_, i) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'beat-cell';
      cell.dataset.row = r; cell.dataset.step = i;
      cell.setAttribute('aria-label', `${name} ${i + 1}`);
      cell.setAttribute('aria-pressed', String(pattern[r][i]));
      row.append(cell);
      return cell;
    }));
    grid.append(row);
  });

  let sound = false, visible = false, raf = 0, origin = 0, next = 0, shown = -1, noise = null;
  const stepTime = 60 / BPM / 4;
  const clock = () => sound && context() ? context().currentTime : performance.now() / 1000;

  function hit(row, when) {
    const a = context();
    if (!a) return;
    const out = a.createGain();
    out.connect(a.destination);
    if (row === 0) {
      const osc = a.createOscillator();
      osc.frequency.setValueAtTime(150, when);
      osc.frequency.exponentialRampToValueAtTime(42, when + .12);
      out.gain.setValueAtTime(.5, when);
      out.gain.exponentialRampToValueAtTime(.001, when + .26);
      osc.connect(out); osc.start(when); osc.stop(when + .28);
      return;
    }
    if (row === 3) {
      const osc = a.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(row === 3 ? 660 : 440, when);
      osc.frequency.exponentialRampToValueAtTime(330, when + .07);
      out.gain.setValueAtTime(.12, when);
      out.gain.exponentialRampToValueAtTime(.001, when + .1);
      osc.connect(out); osc.start(when); osc.stop(when + .12);
      return;
    }
    if (!noise) {
      noise = a.createBuffer(1, a.sampleRate * .3, a.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = a.createBufferSource(), filter = a.createBiquadFilter();
    src.buffer = noise;
    filter.type = row === 1 ? 'bandpass' : 'highpass';
    filter.frequency.value = row === 1 ? 1900 : 7200;
    const length = row === 1 ? .16 : .045;
    out.gain.setValueAtTime(row === 1 ? .28 : .1, when);
    out.gain.exponentialRampToValueAtTime(.001, when + length);
    src.connect(filter).connect(out); src.start(when); src.stop(when + length + .02);
  }

  function show(step) {
    if (step === shown) return;
    cells.forEach((row, r) => {
      if (shown >= 0) row[shown].classList.remove('is-now', 'is-hit');
      row[step].classList.add('is-now');
      if (pattern[r][step]) row[step].classList.add('is-hit');
    });
    shown = step;
    count.textContent = String(step + 1).padStart(2, '0');
  }

  function frame() {
    raf = 0;
    if (!visible || document.hidden || !motionOn()) return;
    const position = (clock() - origin) / stepTime;
    // Sound is booked a little ahead on the audio clock, so it never drifts from the grid.
    while (next <= position + .12 / stepTime) {
      if (sound && next >= position - .5) pattern.forEach((row, r) => { if (row[next % STEPS]) hit(r, origin + next * stepTime); });
      next++;
    }
    show(((Math.floor(position) % STEPS) + STEPS) % STEPS);
    raf = requestAnimationFrame(frame);
  }
  function restart() {
    origin = clock() + .06;
    next = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    if (visible && !document.hidden && motionOn()) raf = requestAnimationFrame(frame);
    else if (!motionOn()) { cells.forEach(row => row.forEach(c => c.classList.remove('is-now', 'is-hit'))); shown = -1; count.textContent = '16'; }
  }

  function setSound(on) {
    sound = on && !!context();
    playButton.setAttribute('aria-pressed', String(sound));
    playButton.querySelector('span').textContent = label(sound ? 'beat.mute' : 'beat.play');
    restart();
  }
  playButton.addEventListener('click', () => setSound(!sound));

  grid.addEventListener('click', e => {
    const cell = e.target.closest('.beat-cell');
    if (!cell) return;
    const r = +cell.dataset.row, i = +cell.dataset.step;
    pattern[r][i] = !pattern[r][i];
    cell.setAttribute('aria-pressed', String(pattern[r][i]));
    if (pattern[r][i] && sound) hit(r, context().currentTime + .01);
  });
  host.querySelector('.beat-random').addEventListener('click', () => {
    const odds = [.24, .14, .5, .16];
    pattern.forEach((row, r) => row.forEach((_, i) => {
      row[i] = Math.random() < odds[r] * (r === 0 && i === 0 ? 4 : r === 1 && i % 8 === 4 ? 5 : 1);
      cells[r][i].setAttribute('aria-pressed', String(row[i]));
    }));
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && sound) setSound(false); else restart();
  }, { threshold: .15 }).observe(host);
  document.addEventListener('visibilitychange', () => { if (document.hidden && sound) setSound(false); else restart(); });
  document.addEventListener('motionchange', restart);
  document.addEventListener('langchange', () => { playButton.querySelector('span').textContent = label(sound ? 'beat.mute' : 'beat.play'); });
  setSound(false);
}
