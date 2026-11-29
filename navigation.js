const root = document.documentElement;
const productPath = './products/slub/';
const flightKey = 'folio-slub-entry';
const modified = event => event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

function typedURL(path) {
  const url = new URL(path,location.href);
  url.searchParams.set('type',root.dataset.type || 'a');
  return url;
}

export function productPage(motionOn) {
  const back = document.querySelector('[data-slub-back]');
  const title = document.querySelector('[data-slub-arrival]');
  back.href = typedURL(back.href);
  let arrival;
  try {
    arrival = JSON.parse(sessionStorage.getItem(flightKey));
    sessionStorage.removeItem(flightKey);
  } catch {}
  const recent = arrival && Date.now() - arrival.at < 5000 && arrival.url === location.href &&
    document.referrer && new URL(document.referrer).pathname === arrival.origin;
  if (recent) {
    history.replaceState({ ...history.state, folioFromIndex: true },'');
    if (motionOn() && arrival.box && root.hasAttribute('data-slub-arriving')) {
      const available = document.fonts.load('555 80px "Folio Sans"',title.textContent)
        .then(fonts=>fonts.some(font=>font.status==='loaded'),()=>false);
      const deadline = new Promise(resolve=>setTimeout(()=>resolve(false),175));
      Promise.race([available,deadline]).then(loaded=>{
        if (loaded && motionOn() && root.hasAttribute('data-slub-arriving')) {
          const rect = title.getBoundingClientRect();
          const {x,y,width,height} = arrival.box;
          title.animate([
            {transform:`translate(${x-rect.left}px,${y-rect.top}px) scale(${width/rect.width},${height/rect.height})`},
            {transform:'none'}
          ],{duration:460,easing:'cubic-bezier(.17,.79,.28,1)'});
          document.querySelector('.product-description').animate(
            [{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],
            {duration:340,delay:90,fill:'backwards',easing:'ease-out'}
          );
        }
        delete root.dataset.slubArriving;
      });
    }
  }
  back.addEventListener('click',event=>{
    if (modified(event) || !history.state?.folioFromIndex) return;
    event.preventDefault();
    history.back();
  });
}

export function navigate(motionOn, setCase, cue) {
  const items = new Map([...document.querySelectorAll('.work-item')].map(item=>[item.id,item]));
  const catalogs = new Map([...document.querySelectorAll('.catalog')].map(node=>[node.closest('section').id,node]));
  const productLinks = [...document.querySelectorAll('[data-slub-link]')];
  let active, handledHash, leaving = false;

  root.classList.add('case-routing');
  history.scrollRestoration = 'manual';
  for (const item of items.values()) {
    item.querySelector('.case-panel').inert = true;
    item.querySelector('.case-trigger').setAttribute('aria-expanded','false');
  }
  for (const link of productLinks) link.href = typedURL(link.href);

  function snapshot() {
    return Object.fromEntries([...catalogs].map(([id,node])=>[id,node.dataset.collection]));
  }

  function remember(extra = {}) {
    history.replaceState({...history.state,folioCollections:snapshot(),...extra},'');
  }

  function expand(item,open) {
    if (!item) return;
    item.toggleAttribute('data-expanded',open);
    item.querySelector('.case-panel').inert = !open;
    item.querySelector('.case-trigger').setAttribute('aria-expanded',String(open));
    setCase(item,open);
  }

  function closeActive(focus = true) {
    if (!active) return;
    const oldPanel = active.querySelector('.case-panel');
    if (focus && oldPanel.contains(document.activeElement))
      active.querySelector('.case-trigger').focus({preventScroll:true});
    expand(active,false);
    active = undefined;
  }

  function collection(id,value,animate=false) {
    const catalog = catalogs.get(id);
    if (!catalog || !['commercial','independent'].includes(value) || value===catalog.dataset.collection) return;
    const moves = animate && motionOn();
    const ink = catalog.querySelector('.collection-ink');
    const oldMask = moves ? getComputedStyle(ink).clipPath : '';
    ink.getAnimations().forEach(animation=>animation.cancel());
    const panels = catalog.querySelectorAll('[data-collection-panel]');
    catalog.dataset.collection = value;
    for (const panel of panels) {
      const visible = panel.dataset.collectionPanel===value;
      if (!visible && active && panel.contains(active)) closeActive(false);
      const rows = [...panel.querySelectorAll('.case-trigger,.catalog-empty')];
      rows.forEach(row=>row.getAnimations().filter(animation=>animation.id==='collection').forEach(animation=>animation.cancel()));
      panel.hidden = !visible;
      if (visible && moves) rows.forEach((row,i)=>{
        const direction=value==='independent' ? 1 : -1;
        const animation=row.animate([
          {opacity:.3,transform:`translate(${direction*14}px,9px)`},
          {opacity:1,transform:'none'}
        ],{duration:375,delay:Math.min(i,5)*31,fill:'backwards',easing:'cubic-bezier(.18,.72,.3,1)'});
        animation.id='collection';
      });
    }
    if(moves) {
      const right=value==='independent';
      const crossing=right ? 'polygon(13% 0,73% 0,86% 100%,23% 100%)' : 'polygon(27% 0,87% 0,77% 100%,14% 100%)';
      ink.animate([
        {clipPath:oldMask,'--switch-flash':0},
        {clipPath:crossing,'--switch-flash':1,offset:.48},
        {clipPath:getComputedStyle(ink).clipPath,'--switch-flash':0}
      ],{duration:435,easing:'cubic-bezier(.38,.03,.3,1)'});
    }
    for (const button of catalog.querySelectorAll('[data-collection-choice]'))
      button.setAttribute('aria-pressed',String(button.dataset.collectionChoice===value));
    document.dispatchEvent(new Event('catalogchange'));
  }

  function jump(target,immediate=false) {
    if (!target) return;
    const home = target.id==='index';
    const distance = home ? scrollY : Math.abs(target.getBoundingClientRect().top);
    const behavior = !immediate && motionOn() && distance < innerHeight*.85 ? 'smooth' : 'instant';
    if (home) window.scrollTo({top:0,behavior});
    else target.scrollIntoView({behavior});
  }

  function openProduct(link,legacy=false) {
    if (leaving) return;
    const url = typedURL(link?.href || productPath);
    if (legacy) { location.replace(url); return; }
    leaving = true;
    const sign = link.querySelector('[data-slub-sign]');
    const rect = sign.getBoundingClientRect();
    const css = getComputedStyle(sign);
    const transfer = motionOn() && rect.bottom>0 && rect.top<innerHeight &&
      document.fonts.check(`555 80px "Folio Sans"`,sign.textContent);
    remember({folioReturn:{y:scrollY,link:productLinks.indexOf(link),hash:location.hash}});
    try {
      sessionStorage.setItem(flightKey,JSON.stringify({
        at:Date.now(),url:url.href,origin:location.pathname,
        box:transfer ? {x:rect.left,y:rect.top,width:rect.width,height:rect.height} : null
      }));
    } catch {}
    if (!transfer) { location.assign(url); return; }

    const ghost = document.createElement('span');
    ghost.className = 'slub-flight';
    ghost.setAttribute('aria-hidden','true');
    ghost.textContent = sign.textContent;
    Object.assign(ghost.style,{
      top:rect.top+'px',left:rect.left+'px',fontFamily:css.fontFamily,
      fontSize:css.fontSize,fontWeight:css.fontWeight,lineHeight:css.lineHeight,
      letterSpacing:css.letterSpacing
    });
    if (sign.offsetWidth) {
      ghost.style.transformOrigin='left top';
      ghost.style.transform=`scale(${rect.width/sign.offsetWidth},${rect.height/sign.offsetHeight})`;
    }
    sign.classList.add('slub-departure');
    document.body.append(ghost);
    if (sign.closest('.product-row')) {
      ghost.animate([{color:css.color},{color:getComputedStyle(document.body).color}],
        {duration:185,fill:'forwards',easing:'ease-in'});
    }
    root.classList.add('slub-exiting');
    setTimeout(()=>location.assign(url),190);
  }

  function route({scroll=true,immediate=false,restore=false}={}) {
    handledHash = location.hash;
    const id = handledHash.slice(1);
    if (id==='slub') { openProduct(null,true); return; }
    if (restore) {
      for (const [chapter,value] of Object.entries(history.state?.folioCollections || {})) collection(chapter,value);
    }
    const item = items.get(id);
    if (active!==item) {
      closeActive();
      if (item) {
        const panel=item.closest('[data-collection-panel]');
        collection(item.closest('section').id,panel.dataset.collectionPanel);
        active=item;
        expand(active,true);
      }
    }
    if (scroll) jump(item || document.getElementById(id || 'index'),immediate);
    remember();
  }

  function follow(link) {
    const item=items.get(link.hash.slice(1));
    const row=link.matches('.case-trigger');
    const url=row && item===active ? '#'+item.closest('section').id : link.hash;
    if (url!==location.hash) {
      remember();
      history.pushState({folioCollections:snapshot()},'',url);
    }
    route({scroll:!row || !item});
    cue(!row);
  }

  document.addEventListener('click',event=>{
    if (modified(event)) return;
    const product = event.target.closest('[data-slub-link]');
    const option = event.target.closest('[data-collection-choice]');
    const link = event.target.closest('a[href^="#"]');
    if (product) {
      event.preventDefault();
      if (!leaving) cue(true);
      openProduct(product);
    } else if (option) {
      const chapter = option.closest('section').id;
      const previous = active;
      collection(chapter,option.dataset.collectionChoice,true);
      if (previous && !active && location.hash === '#'+previous.id) history.replaceState(history.state,'','#'+chapter);
      handledHash = location.hash;
      remember();
      cue();
    } else if (link && !link.matches('.skip')) {
      event.preventDefault();
      follow(link);
    } else if (event.target.closest('summary,button:not(.sound-toggle)')) cue();
  });

  document.addEventListener('keydown',event=>{
    const option=event.target.closest('[data-collection-choice]');
    const link=event.target.closest('.case-trigger');
    if (option && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      const next=option.parentElement.querySelector(`[data-collection-choice="${event.key==='ArrowLeft'?'commercial':'independent'}"]`);
      event.preventDefault();
      next.focus();
      next.click();
    } else if (link && event.key===' ') {
      event.preventDefault();
      if (!event.repeat) follow(link);
    }
  });

  function restoreRoute() {
    if (handledHash!==location.hash) route({immediate:true,restore:true});
  }
  window.addEventListener('popstate',restoreRoute);
  window.addEventListener('hashchange',restoreRoute);

  function fromProduct() {
    leaving=false;
    root.classList.remove('slub-exiting');
    document.querySelector('.slub-flight')?.remove();
    document.querySelector('.slub-departure')?.classList.remove('slub-departure');
    const saved = history.state?.folioReturn;
    if (!saved) return;
    remember({folioReturn:null});
    const link=productLinks[saved.link];
    const apply=()=>{
      if(location.hash!==saved.hash&&saved.hash!==undefined)return;
      window.scrollTo(0,saved.y);
    };
    apply();
    link?.focus({preventScroll:true});
    document.fonts.ready.then(()=>requestAnimationFrame(apply));
  }

  const returning = history.state?.folioReturn;
  requestAnimationFrame(()=>{
    route({scroll:!returning && !!location.hash,immediate:true,restore:true});
    if (returning) fromProduct();
  });
  window.addEventListener('pageshow',event=>{ if (event.persisted) fromProduct(); });
  window.addEventListener('pagehide',()=>{ if (active) setCase(active,false); });
  document.addEventListener('motionchange',()=>{
    if(motionOn())return;
    for(const catalog of catalogs.values()) {
      catalog.querySelector('.collection-ink').getAnimations().forEach(animation=>animation.cancel());
      catalog.querySelectorAll('.case-trigger,.catalog-empty').forEach(row=>
        row.getAnimations().filter(animation=>animation.id==='collection').forEach(animation=>animation.cancel()));
    }
  });
}
