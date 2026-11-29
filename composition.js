// Scroll only changes which of the two page surfaces is in front.
export function compose(motionOn) {
  const index = document.getElementById('index');
  const about = document.getElementById('about');
  const design = [...document.querySelectorAll('#work .work-item')].slice(0,3);
  const header = document.querySelector('.masthead');
  let pending = 0, headerHeight = 0, viewport = 0, previousScale;

  function paint() {
    pending = 0;
    const t = Math.min(1,Math.max(0,(viewport-about.getBoundingClientRect().top)/(viewport*.31)));
    const scale = motionOn() ? 1-.052*t*t*(3-2*t) : 1;
    if (scale !== previousScale) {
      index.style.setProperty('--page-scale',scale);
      previousScale = scale;
    }

    if (motionOn()) {
      for (const [i,item] of design.entries()) {
        const box = item.getBoundingClientRect();
        const approach = Math.max(0,Math.min(1,(viewport*.88-box.top)/(viewport*.21)));
        const travel = i === 0 ? 8 : -Math.min(15,box.width*.023);
        item.style.setProperty('--stair-offset',Math.round((1-approach)*travel)+'px');
      }
    }
  }

  function schedule() { if (!pending) pending = requestAnimationFrame(paint); }

  function measure() {
    viewport = innerHeight;
    headerHeight = header.offsetHeight;
    index.style.setProperty('--index-top',Math.min(headerHeight,viewport-index.offsetHeight)+'px');
    schedule();
  }

  new ResizeObserver(measure).observe(index);
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('motionchange',schedule);
  measure();
}
