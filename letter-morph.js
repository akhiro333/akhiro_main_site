const clamp = value => Math.min(1,Math.max(0,value));

export function letterMorph(enabled) {
  const labels = [...document.querySelectorAll('[data-morph],.case-trigger h3')].map(node => {
    const source=document.createElement('span');
    source.className='morph-source';
    source.append(...node.childNodes);
    node.append(source);
    return {node,source};
  });
  if(!labels.length)return;

  const range=document.createRange();
  const visible=new Set(),active=new Set();
  const byNode=new Map(labels.map(label=>[label.node,label]));
  let pointer,frame=0,previous=0;
  const segmenter=typeof Intl.Segmenter==='function' ? new Intl.Segmenter() : null;

  function remove(label) {
    label.layer?.remove();
    label.node.classList.remove('morph-active');
    for(const letter of label.glyphs || []){
      letter.amount=0;
      for(const property of ['--glyph-weight','--glyph-tilt','--glyph-width'])
        letter.glyph.style.removeProperty(property);
    }
    active.delete(label);
  }

  function prepare(label,box,css) {
    const {node,source}=label;
    remove(label);
    const layer=document.createElement('span');
    layer.className='morph-ink';
    layer.setAttribute('aria-hidden','true');
    const size=parseFloat(css.fontSize);
    const line=parseFloat(css.lineHeight) || size*1.2;
    const base=parseFloat(css.getPropertyValue('--morph-weight'));
    const peak=parseFloat(css.getPropertyValue('--morph-peak'));
    const reach=size*(parseFloat(css.getPropertyValue('--morph-reach')) || 1.18);
    const sx=box.width/node.offsetWidth,sy=box.height/node.offsetHeight;
    const text=source.firstChild;
    const segments=segmenter ? segmenter.segment(text.data) :
      text.data.matchAll(/./gu);
    const glyphs=[];
    for(const part of segments) {
      const {segment=part[0],index}=part;
      if(!segment.trim())continue;
      range.setStart(text,index); range.setEnd(text,index+segment.length);
      const rect=range.getBoundingClientRect();
      const x=(rect.left-box.left)/sx;
      const height=rect.height/sy,top=(rect.top-box.top)/sy;
      const glyph=document.createElement('span');
      glyph.className='morph-glyph';
      glyph.dataset.glyph=segment;
      const lineTop=top+(height-line)/2;
      glyph.style.left=x+'px';
      glyph.style.top=lineTop+'px';
      layer.append(glyph);
      glyphs.push({glyph,x:x+rect.width/sx/2,y:top+height/2,amount:0});
    }
    Object.assign(label,{layer,glyphs,size,base,peak,reach,width:node.offsetWidth,height:node.offsetHeight});
  }

  function paint(now) {
    frame=0;
    if(!enabled() || document.hidden)return;
    const delta=previous ? Math.min(now-previous,50) : 17;
    previous=now;
    const keyboard=document.activeElement?.matches('.case-trigger:focus-visible') ? document.activeElement : null;
    let moving=false;
    for(const label of new Set([...visible,...active])) {
      const {node}=label;
      const wasActive=active.has(label);
      const focused=keyboard?.contains(node);
      if(!pointer&&!focused&&!wasActive)continue;
      const box=node.getBoundingClientRect();
      if(!box.width || !box.height){remove(label);continue;}
      const margin=(label.size || parseFloat(getComputedStyle(node).fontSize))*1.05;
      const near=pointer && pointer.x>box.left-margin && pointer.x<box.right+margin &&
        pointer.y>box.top-margin && pointer.y<box.bottom+margin;
      if(!near&&!focused&&!wasActive)continue;
      if(!label.glyphs || node.offsetWidth!==label.width || node.offsetHeight!==label.height ||
         (label.size && label.size!==parseFloat(getComputedStyle(node).fontSize))) {
        prepare(label,box,getComputedStyle(node));
      }
      const {size}=label;
      const sx=box.width/label.width,sy=box.height/label.height;
      const px=near ? (pointer.x-box.left)/sx : 0;
      const py=near ? (pointer.y-box.top)/sy : 0;
      let lit=false;
      for(const letter of label.glyphs) {
        const {glyph,x,y}=letter;
        const dy=Math.max(0,Math.abs(y-py)-size*.27);
        const distance=Math.hypot((x-px)/label.reach,dy/(size*.58));
        const t=near ? clamp(1-distance) : 0;
        const target=Math.max(t*t*(3-2*t),focused ? .76 : 0);
        const residual=target-letter.amount;
        if(residual){
          const ease=1-Math.exp(-delta/(residual>0 ? 64 : 96));
          letter.amount=Math.abs(residual)<.006 ? target : letter.amount+residual*ease;
          glyph.style.setProperty('--glyph-weight',(label.base+(label.peak-label.base)*letter.amount).toFixed(1));
          glyph.style.setProperty('--glyph-tilt',(-13*letter.amount).toFixed(2)+'deg');
          glyph.style.setProperty('--glyph-width',(1-.115*letter.amount).toFixed(3));
        }
        moving ||= letter.amount!==target;
        lit ||= letter.amount>.006;
      }
      if(lit&&!active.has(label)){
        node.append(label.layer);
        node.classList.add('morph-active');
        active.add(label);
      } else if(!lit&&active.has(label))remove(label);
    }
    if(moving)schedule();
    else previous=0;
  }

  function schedule(){if(!frame&&enabled()&&!document.hidden)frame=requestAnimationFrame(paint);}
  function clearPointer(){pointer=undefined;schedule();}
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries) {
      const label=byNode.get(target);
      if(isIntersecting)visible.add(label);
      else {visible.delete(label);remove(label);}
    }
    schedule();
  },{rootMargin:'100px'});
  for(const {node} of labels)observer.observe(node);

  document.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    pointer={x:event.clientX,y:event.clientY};
    schedule();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',clearPointer);
  window.addEventListener('blur',clearPointer);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  document.addEventListener('focusin',schedule);
  document.addEventListener('focusout',schedule);
  document.addEventListener('motionchange',()=>{
    if(enabled()){schedule();return;}
    cancelAnimationFrame(frame);frame=previous=0;
    for(const label of active)remove(label);
  });
  document.fonts.ready.then(()=>{
    for(const label of labels){remove(label);label.glyphs=undefined;}
    schedule();
  });
}
