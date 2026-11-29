(() => {
  const params = new URLSearchParams(location.search);
  const variant = params.get('type') === 'b' ? 'b' : 'a';
  const root = document.documentElement;
  root.dataset.type = variant;
  if (root.dataset.page === 'slub') {
    try {
      const entry = JSON.parse(sessionStorage.getItem('folio-slub-entry'));
      if (entry?.box && entry.url === location.href && Date.now()-entry.at<5000 &&
          document.referrer && new URL(document.referrer).pathname===entry.origin &&
          sessionStorage.getItem('folio-motion')!=='off' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        root.dataset.slubArriving = '';
        setTimeout(()=>delete root.dataset.slubArriving,280);
      }
    } catch {}
  }
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('fonts/type-' + variant + '.css',document.currentScript.src).href;
  document.head.append(sheet);
})();
