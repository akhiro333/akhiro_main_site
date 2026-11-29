const ease = t => t*t*(3-2*t);
const clamp = t => Math.min(1,Math.max(0,t));

export function compose(motionOn) {
  const index=document.getElementById('index');
  const about=document.getElementById('about');
  const groups=[...document.querySelectorAll('.catalog .work-list')].map(list=>({
    panel:list.closest('[data-collection-panel]'),
    rows:[...list.children].map(element=>({element,offset:null}))
  }));
  const slub=document.querySelector('.product-row');
  const header=document.querySelector('.masthead');
  let pending=0,viewport=0,sideTravel=0,mobile=false,previousScale,previousTime=0,previousScroll=scrollY;

  function paint(now) {
    pending=0;
    const motion=motionOn();
    const t=clamp((viewport-about.getBoundingClientRect().top)/(viewport*.31));
    const scale=motion ? 1-.052*ease(t) : 1;
    if(scale!==previousScale){
      index.style.setProperty('--page-scale',scale);
      previousScale=scale;
    }
    const rise=clamp((viewport*.92-slub.getBoundingClientRect().top)/(viewport*.28));
    slub.style.setProperty('--slub-rise',motion ? .91+.09*ease(rise) : 1);
    if(!motion)return;

    const jump=Math.abs(scrollY-previousScroll)>viewport*.66;
    const follow=1-Math.exp(-Math.max(1,Math.min(50,now-previousTime))/56);
    previousTime=now;
    previousScroll=scrollY;
    let settling=false;
    for(const {panel,rows} of groups){
      if(panel.hidden)continue;
      const targets=rows.map(({element},i)=>{
        const top=element.getBoundingClientRect().top;
        const phase=clamp((viewport*.97-top-Math.min(4,i)*16)/(viewport*(mobile ? .47 : .57)));
        return 1-ease(phase);
      });
      rows.forEach((row,i)=>{
        const target=targets[i];
        const difference=target-row.offset;
        const offset=jump || row.offset===null || Math.abs(difference)<.004 ? target : row.offset+difference*follow;
        if(row.offset!==offset){
          const swing=sideTravel*(i%3===1 ? -.65 : 1);
          const lift=(mobile ? 38 : 77)+(i%3)*(mobile ? 3 : 6);
          row.element.style.setProperty('--stair-x',(offset*swing).toFixed(2)+'px');
          row.element.style.setProperty('--stair-y',(offset*lift).toFixed(2)+'px');
          row.offset=offset;
        }
        settling ||= offset!==target;
      });
    }
    if(settling)schedule();
  }

  function schedule() { if(!pending)pending=requestAnimationFrame(paint); }

  function measure() {
    viewport=innerHeight;
    const narrow=innerWidth<=620;
    const travel=narrow ? 14 : Math.min(47,innerWidth*.041-8);
    if(narrow!==mobile || sideTravel!==travel){
      mobile=narrow;
      sideTravel=travel;
      for(const {rows} of groups)rows.forEach(row=>{row.offset=null;});
    }
    index.style.setProperty('--index-top',Math.min(header.offsetHeight,viewport-index.offsetHeight)+'px');
    schedule();
  }

  const resize=new ResizeObserver(measure);
  resize.observe(index);
  resize.observe(header);
  resize.observe(document.querySelector('main'));
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('motionchange',measure);
  document.addEventListener('catalogchange',schedule);
  measure();
}
