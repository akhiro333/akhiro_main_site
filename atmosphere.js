const step = 8;
const lookback = 14;
const cadence = 16;
const grid = { x:9, y:10, brushSize:14 };
const glyphs = ['−','>','o'];

const clamp = n => Math.min(1,Math.max(0,n));
const smooth = n => clamp(n)**2*(3-2*clamp(n));
const mix = (a,b,t) => a+(b-a)*t;

export function atmosphere(enabled) {
  const canvas = document.querySelector('.trail');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const main = document.querySelector('main');
  const text = '.hero-line, .hero-facts, main h2, .row-name, .about-bio, .about-more, .sec-note, .services li, .fact, .status-task, .tile-cap, .tile-text, .hero-foot p';
  const range = document.createRange();
  const atlas = document.createElement('canvas');
  const brush = atlas.getContext('2d');
  const cells = new Map();
  const input = [];
  const raster = prepareRaster();
  let tile, ink, dark, previousBounds, zones = [];
  let lead, head, stamp, quietAt = -Infinity, resumedAt = -Infinity, speed = 0, nextStep = 0, scheduled = 0, dirty = true;

  function palette() {
    ink = getComputedStyle(root).getPropertyValue('--ink').trim();
    dark = root.dataset.theme === 'dark';
    const dpi = Math.min(devicePixelRatio || 1,2);
    tile = Math.ceil(grid.brushSize*dpi);
    atlas.width = tile*glyphs.length;
    atlas.height = tile;
    brush.textBaseline = 'middle';
    brush.textAlign = 'center';
    brush.font = '530 '+9*dpi+'px "Folio Mono", monospace';
    brush.fillStyle = ink;
    glyphs.forEach((symbol,i)=>brush.fillText(symbol,(i+.5)*tile,tile*.5+(i===0 ? .7*dpi : 0)));
    raster?.(ink);
    schedule();
  }

  function resize() {
    const dpi = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.round(innerWidth*dpi);
    canvas.height = Math.round(innerHeight*dpi);
    canvas.style.width = innerWidth+'px';
    canvas.style.height = innerHeight+'px';
    ctx.setTransform(dpi,0,0,dpi,0,0);
    previousBounds = undefined;
    cells.clear();
    clearInput();
    palette();
  }

  function measure() {
    zones = [];
    for (const node of main.querySelectorAll(text)) {
      const bounds = node.getBoundingClientRect();
      if (bounds.height===0 || bounds.bottom < -45 || bounds.top>innerHeight+45 || node.closest('[hidden], [inert]')) continue;
      range.selectNodeContents(node);
      const lines = [];
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue;
        const limit = Math.min(27,rect.height*.44);
        const existing = lines.find(line=>Math.abs(line.mid-(rect.top+rect.height/2))<limit);
        const ascender = rect.height*.14;
        const descender = rect.height*.125;
        if (existing) {
          existing.left = Math.min(existing.left,rect.left);
          existing.right = Math.max(existing.right,rect.right);
          existing.top = Math.min(existing.top,rect.top+ascender);
          existing.bottom = Math.max(existing.bottom,rect.bottom-descender);
        } else lines.push({left:rect.left,right:rect.right,top:rect.top+ascender,bottom:rect.bottom-descender,mid:rect.top+rect.height/2});
      }
      lines.sort((a,b)=>a.top-b.top);
      for (let i=1;i<lines.length;i++) {
        const above=lines[i-1], below=lines[i];
        const gap=below.top-above.bottom;
        if (gap>0 && gap<27 && Math.min(above.right,below.right)>Math.max(above.left,below.left)) {
          above.bottom+=gap/2;
          below.top-=gap/2;
        }
      }
      zones.push(...lines);
    }
    dirty=false;
  }

  function shade(x,y) {
    let lower = 0;
    for (const line of zones) {
      const dx=Math.max(0,line.left-x,x-line.right);
      const dy=Math.max(0,line.top-y,y-line.bottom);
      if(dx>=48 || dy>=48)continue;
      const distance=Math.hypot(dx,dy);
      lower=Math.max(lower,1-smooth((distance-2)/46));
    }
    return 1-lower*.86;
  }

  function sample(t) {
    const index=input.findIndex(point=>point.t>=t);
    if (index<=0) return index===0 ? input[0] : input.at(-1);
    const a=input[index-1], b=input[index];
    const u=clamp((t-a.t)/(b.t-a.t));
    return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)};
  }

  function value(cell,t) {
    const age=t-cell.start;
    if(age<=0)return 0;
    const arrival=smooth(age/cell.rise);
    const drying=1-smooth((age-cell.hold)/(cell.life-cell.hold));
    return cell.energy*arrival*drying;
  }

  function imprint(x,y,t,dx,dy,restart) {
    const heading=Math.hypot(dx,dy) || 1;
    const u=dx/heading,v=dy/heading;
    const fast=smooth((speed-160)/570);
    const width=mix(23,19,fast),length=mix(22,14,fast);
    const col=Math.round(x/grid.x),row=Math.round(y/grid.y);
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++) {
      const px=(col+i)*grid.x,py=(row+j)*grid.y;
      const xx=px-x,yy=py-y;
      const d=Math.hypot((xx*u+yy*v)/length,(yy*u-xx*v)/width);
      if(d>=1)continue;
      const key=(row+j)*131072+col+i;
      const grain=Math.sin(key*3.714)*.5+.5;
      const patch=Math.sin((col+i)*.79+Math.cos((row+j)*.41)*2.5)*.5+.5;
      if(grain<.09+fast*.085+d*.07)continue;
      const energy=(1-d**1.75)*(.64+.29*patch+.22*grain)*(1-fast*.21);
      if(energy<.16)continue;
      const old=cells.get(key);
      if(old && Math.max(value(old,t),t-old.start<old.rise?old.energy:0)>energy*.84)continue;
      const start=t+grain*mix(26,5,restart);
      const rise=(mix(88,35,fast)+grain*22)*mix(1,.29,restart);
      const hold=70+125*patch+(1-fast)*65;
      const life=540+415*patch+165*grain+265*energy;
      cells.set(key,{x:px,y:py,energy,start,rise,hold,life,fast});
    }
  }

  function evolve(now) {
    if (!input.length || now-input.at(-1).t>300) return false;
    nextStep=Math.max(nextStep,now-124);
    while(nextStep<=now) {
      const delayed=sample(nextStep-lookback);
      const current=sample(nextStep),prior=sample(nextStep-16);
      const inputSpeed=Math.hypot(current.x-prior.x,current.y-prior.y)*62.5;
      if(inputSpeed<130){
        const earlier=sample(nextStep-72);
        if(Math.hypot(current.x-earlier.x,current.y-earlier.y)<9)quietAt=nextStep;
      }
      if(inputSpeed>240 && nextStep-quietAt<155 && nextStep-resumedAt>400)resumedAt=nextStep;
      const startWindow=1-smooth((nextStep-resumedAt-145)/250);
      const restart=startWindow*smooth((inputSpeed-85)/215);
      const pointer={x:mix(delayed.x,current.x,restart),y:mix(delayed.y,current.y,restart)};
      lead ||= {...pointer};
      head ||= {...pointer};
      stamp ||= {...pointer,t:nextStep};
      // Two damped stages carry the gesture through a turn without overshooting the pointer.
      const pace=smooth((Math.hypot(pointer.x-head.x,pointer.y-head.y)-14)/55);
      const pull=mix(mix(.31,.44,pace),.89,restart),follow=mix(mix(.25,.33,pace),.74,restart);
      lead.x=mix(lead.x,pointer.x,pull); lead.y=mix(lead.y,pointer.y,pull);
      const dx=(lead.x-head.x)*follow,dy=(lead.y-head.y)*follow;
      head.x+=dx; head.y+=dy;
      speed=mix(speed,Math.hypot(dx,dy)/step*1000,.21);
      const distance=Math.hypot(head.x-stamp.x,head.y-stamp.y);
      if(nextStep-stamp.t>=cadence && distance>1.7) {
        imprint(head.x,head.y,nextStep,head.x-stamp.x,head.y-stamp.y,restart);
        stamp={...head,t:nextStep};
      }
      nextStep+=step;
    }
    while(input.length>2 && input[1].t<now-148)input.shift();
    return true;
  }

  function draw(now) {
    if(previousBounds)ctx.clearRect(...previousBounds);
    previousBounds=undefined;
    let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
    const radius=grid.brushSize/2;
    for(const [key,cell] of cells) {
      const energy=value(cell,now);
      if(now>cell.start+cell.life){cells.delete(key);continue;}
      if(energy<.075)continue;
      const x=cell.x-scrollX,y=cell.y-scrollY;
      if(y < -radius || y > innerHeight+radius || x < -radius || x > innerWidth+radius)continue;
      const glyph=energy>.68+.22*cell.fast ? 2 : energy>.30+.16*cell.fast ? 1 : 0;
      const presence=smooth((energy-.075)/.72);
      const alpha=smooth((energy-.064)/.13)*(dark ? .32+.5*presence : .24+.46*presence)*shade(x,y);
      ctx.globalAlpha=alpha;
      ctx.drawImage(atlas,glyph*tile,0,tile,tile,x-radius,y-radius,grid.brushSize,grid.brushSize);
      x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);
    }
    ctx.globalAlpha=1;
    if(x1!==Infinity)previousBounds=[x1-radius-2,y1-radius-2,x2-x1+radius*2+4,y2-y1+radius*2+4];
  }

  function tick(now) {
    scheduled=0;
    if(!enabled()||document.hidden)return;
    if(dirty)measure();
    const moving=evolve(now);
    draw(now);
    if(moving||cells.size)schedule();
  }

  function schedule() {
    if(!scheduled&&enabled()&&!document.hidden&&(input.length||cells.size||previousBounds))
      scheduled=requestAnimationFrame(tick);
  }

  function clearInput() {
    input.length=0;
    lead=head=stamp=undefined;
    quietAt=resumedAt=-Infinity;
    speed=0;
    dirty=true;
    schedule();
  }

  function track(event) {
    if(!enabled()||event.target.closest?.('header,.entry,video'))return;
    if(event.pointerType==='touch')return;
    const now=performance.now();
    const coalesced=event.getCoalescedEvents?.();
    for (const point of coalesced?.length ? coalesced : [event]) {
      const position={x:point.clientX+scrollX,y:point.clientY+scrollY};
      const last=input.at(-1);
      const stampTime=now-point.timeStamp>2000 || point.timeStamp>now+80 ? now : point.timeStamp;
      const t=Math.max((last?.t ?? -1)+.01,stampTime);
      if(last && t-last.t>165) {
        const before={...last,t:t-step};
        input.splice(0,input.length,before);
        if(nextStep<before.t)nextStep=before.t;
        lead=head=stamp=undefined; quietAt=t; resumedAt=-Infinity; speed=0;
      }
      if(!input.length)nextStep=t;
      input.push({...position,t});
    }
    schedule();
  }

  function changed() {
    palette();
    if(enabled())return;
    cancelAnimationFrame(scheduled);
    scheduled=0;
    cells.clear();
    clearInput();
    draw(performance.now());
  }
  const invalidate=()=>{dirty=true; schedule();};
  window.addEventListener('scroll',clearInput,{passive:true});
  window.addEventListener('resize',resize);
  document.addEventListener('pointermove',track,{passive:true});
  root.addEventListener('pointerleave',clearInput);
  document.addEventListener('themechange',palette);
  document.addEventListener('motionchange',changed);
  document.addEventListener('catalogchange',invalidate);
  document.addEventListener('visibilitychange',clearInput);
  new ResizeObserver(invalidate).observe(main);
  document.fonts.ready.then(()=>{palette();invalidate();});
  resize();
}

function prepareRaster() {
  const target=document.querySelector('[data-pixel]');
  if(!target)return;
  const canvas=target.querySelector('canvas');
  const pen=target.querySelector('.pen-ink');
  let ready=false, tint;
  function draw(ink) {
    tint=ink;
    if(!ready||!pen.offsetWidth)return;
    const css=getComputedStyle(pen);
    const units=34;
    const size=parseFloat(css.fontSize)/units,pad=4,baseline=units+2;
    canvas.width=Math.ceil(pen.offsetWidth/size)+pad*2;
    canvas.height=units+15;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.font=`italic 400 ${units}px Instrument, serif`;
    ctx.letterSpacing=(parseFloat(css.letterSpacing)||0)/size+'px';
    ctx.fillStyle=ink;
    ctx.fillText(pen.textContent,pad,baseline);
    const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)
      if(data[(y*canvas.width+x)*4+3]>=94)ctx.fillRect(x,y,1,1);
    canvas.style.width=canvas.width*size+'px';
    canvas.style.height=canvas.height*size+'px';
    canvas.style.left=-pad*size+'px';
    canvas.style.top=target.querySelector('i').offsetTop-baseline*size+'px';
    target.setAttribute('data-ready','');
  }
  document.fonts.load('italic 400 34px Instrument').then(fonts=>{
    ready=fonts.length>0;
    if(tint)draw(tint);
  });
  return draw;
}
