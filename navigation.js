export function navigate(motionOn, setCase, cue) {
  const root = document.documentElement;
  const items = new Map([...document.querySelectorAll('.work-item')].map(item => [item.id,item]));
  let active;
  let handledHash;

  root.classList.add('case-routing');
  for (const item of items.values()) {
    item.querySelector('.case-panel').inert = true;
    item.querySelector('.case-trigger').setAttribute('aria-expanded','false');
  }

  function expand(item, open) {
    if (!item) return;
    item.toggleAttribute('data-expanded',open);
    item.querySelector('.case-panel').inert = !open;
    item.querySelector('.case-trigger').setAttribute('aria-expanded',String(open));
    setCase(item,open);
  }

  function jump(target, immediate = false) {
    if (!target) return;
    if (target.id === 'index') {
      window.scrollTo({top:0,behavior:!immediate && motionOn() && scrollY < innerHeight ? 'smooth' : 'instant'});
      return;
    }
    const close = Math.abs(target.getBoundingClientRect().top) < innerHeight * .85;
    target.scrollIntoView({ behavior: !immediate && motionOn() && close ? 'smooth' : 'instant' });
  }

  function route({ scroll = true, immediate = false } = {}) {
    handledHash = location.hash;
    const id = location.hash.slice(1);
    const item = items.get(id);
    if (active !== item) {
      if (active) {
        const oldPanel = active.querySelector('.case-panel');
        if (oldPanel.contains(document.activeElement)) active.querySelector('.case-trigger').focus({preventScroll:true});
        expand(active,false);
      }
      active = item;
      expand(active,true);
    }
    if (scroll) jump(item || document.getElementById(id || 'index'),immediate);
  }

  function follow(link) {
    const item = items.get(link.hash.slice(1));
    const row = link.classList.contains('case-trigger');
    const close = row && item === active;
    const url = close ? '#' + item.closest('section').id : link.hash;
    if (url !== location.hash) history.pushState(null,'',url);
    route({scroll:!row || !item});
    cue(!row);
  }

  document.addEventListener('click',event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (link && !link.classList.contains('skip')) {
      event.preventDefault();
      follow(link);
    } else if (event.target.closest('summary, button:not(.sound-toggle)')) cue();
  });
  document.addEventListener('keydown',event => {
    const link = event.target.closest('.case-trigger');
    if (link && event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) follow(link);
    }
  });

  function restore() {
    if (handledHash !== location.hash) route({immediate:true});
  }
  window.addEventListener('popstate',restore);
  window.addEventListener('hashchange',restore);
  if (location.hash) requestAnimationFrame(() => route({immediate:true}));
  else handledHash = '';
}
