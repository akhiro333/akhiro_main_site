const tau = Math.PI * 2;
const clamp = n => Math.max(0,Math.min(1,n));
const ease = n => clamp(n)**2*(3-2*clamp(n));
const blend = (a,b,t) => a+(b-a)*t;

const petals = [
  ...ring(5,-.23,.18,.90,.49,0),
  ...ring(5,.32,.09,.72,.35,1),
  ...ring(4,-.12,.00,.49,.27,2),
  ...ring(4,.47,-.06,.30,.17,3)
];

function ring(count,start,root,length,width,layer) {
  return Array.from({length:count},(_,i)=>({
    angle:start+i*tau/count,root,length:length*(.90+(i*7%5)*.034),width,
    layer, bend: Math.sin(i*3.14+layer*1.78)*.28, seed:i*.21+layer*.48
  }));
}

function colored(ink,paper,pink) {
  const colors=[paper,pink,ink].map(color=>{
    const full=color.length===4?[...color.slice(1)].map(c=>c+c).join(''):color.slice(1);
    return full.match(/../g).map(c=>parseInt(c,16));
  });
  const [light,rose,dark]=colors;
  const mixed=(a,b,t)=>a.map((value,i)=>blend(value,b[i],t));
  const stops=[light,mixed(light,rose,.42),rose,mixed(rose,dark,.49),dark];
  return Array.from({length:36},(_,i)=>{
    const phase=i/35*4;
    const index=Math.min(3,Math.floor(phase));
    return 'rgb('+stops[index].map((value,ch)=>Math.round(blend(value,stops[index+1][ch],phase-index))).join(',')+')';
  });
}

function flowerAt(ctx,w,h,time,palette) {
  const reveal=ease((time-.7)/3.8);
  const presence=ease((time-.25)/1.42);
  const dust=ease((time-7.9)/2.7);
  const radius=Math.min(w*.414,h*.43);
  const font=Math.max(7.2,Math.min(11.2,radius*.063));
  const dx=font*.67, dy=font*.81;
  const cx=w*.47, cy=h*.51;
  const opening=blend(.085,1,reveal);
  const glyphs=".:+*ov#%@";
  ctx.font=`${font}px Departure, monospace`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  if(time<1.2){
    ctx.globalAlpha=.2+ease(time/1.2)*.6;
    ctx.fillStyle=palette[19];
    ctx.fillText(time<.6?'.':'*',cx,cy);
    ctx.globalAlpha=1;
  }
  if(presence<=.02)return;
  const shape=petals.map(p=>{
    const lag=ease((time-1.10-p.seed*.46)/3.15);
    const angle=p.angle+(1-lag)*(.42+p.bend);
    return {...p,cos:Math.cos(angle),sin:Math.sin(angle),
      length:p.length*blend(.72,1,lag), growth:blend(.53,1,lag)};
  });
  for(let row=Math.floor(-radius/dy);row<=Math.ceil(radius/dy);row++){
    for(let col=Math.floor(-radius/dx*1.16);col<=Math.ceil(radius/dx*1.16);col++){
      const u=col*dx/radius/opening, v=row*dy/radius/opening;
      const radial=Math.hypot(u,v);
      if(radial>1.15)continue;
      const seed=((col*13711+row*13933+119687)%157+157)%157/157;
      let level=0;
      for(const petal of shape){
        const along=u*petal.cos+v*petal.sin;
        const side=v*petal.cos-u*petal.sin;
        const skew=petal.bend*(along-.33)*(along-.33)*1.75;
        const t=(along-petal.root+Math.cos((side-skew)*5+petal.seed)*.031)/petal.length;
        if(t<=0||t>=1)continue;
        const width=Math.sin(Math.PI*t)**.58*petal.width*petal.growth*(.73+t*.29);
        const xx=(side-skew)/width;
        const edge=Math.abs(xx);
        if(edge>1)continue;
        const ridge=Math.sin(t*6.3-xx*2.9+petal.seed+petal.layer*.32);
        const lip=ease((t-.72)/.21);
        const highlight=Math.cos(xx*3.15-.58)*.102+ridge*.175+lip*.26;
        const crease=(1-ease((t-.16)/.63))*.26 + ease((edge-.78)/.22)*.29;
        level=clamp(.43+crease-highlight+petal.layer*.065+.076*(u+v)+.049*(seed-.45));
        if (edge>.91 && t>.78) level*=blend(.60,1,(1-edge)/.09);
      }
      if(radial<.121){
        const swirl=Math.sin(Math.atan2(v,u)*3-radial*47+reveal*2);
        level=Math.max(level,.60+swirl*.19);
      }
      if(level<.12)continue;
      const freed=dust>0 && radial>blend(1.06,.64,dust) && seed>blend(1,.35,dust);
      const move=freed ? dust*radius*(.47+seed*.76) : 0;
      const density=clamp(level*.93*(.78+seed*.35));
      const alpha=presence*(freed ? (1-dust)**1.25 : 1);
      if(alpha<.03)continue;
      ctx.globalAlpha=alpha;
      ctx.fillStyle=palette[Math.round(clamp(level*.97+.028)*35)];
      ctx.fillText(glyphs[Math.min(8,Math.floor(density*9))],
        cx+col*dx+move,cy+row*dy-move*(.17+.065*Math.sin(row*2.7)));
    }
  }
  ctx.globalAlpha=1;
}

export function contactFlower(motionOn) {
  const canvas=document.querySelector('.contact-flower canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  let visible=false,w=0,h=0,time=0,last=0,frame=0,palette;
  let redraw=true;
  const end=10.65;

  function schedule() { if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(paint); }
  function paint(now) {
    frame=0;
    if(!visible||document.hidden||!w||!h)return;
    const moving=motionOn()&&time<end;
    const dt=last?now-last:0;
    if(moving&&last&&dt<31&&!redraw){schedule();return;}
    if(moving)time=Math.min(end,time+Math.min(65,dt)/1000);
    if(moving||redraw){
      ctx.clearRect(0,0,w,h);
      flowerAt(ctx,w,h,motionOn()?time:5.7,palette);
      redraw=false;
    }
    last=now;
    if(moving)schedule();
  }

  function updatePalette(){
    const css=getComputedStyle(document.documentElement);
    const color=name=>css.getPropertyValue(name).trim();
    palette=colored(color('--ink'),color('--paper'),color('--accent'));
    redraw=true;
    schedule();
  }
  const watch=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    last=0;
    if(visible)redraw=true;
    schedule();
  },{threshold:.18});
  watch.observe(canvas);
  new ResizeObserver(([entry])=>{
    const dpr=Math.min(devicePixelRatio||1,2);
    w=entry.contentRect.width; h=entry.contentRect.height;
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    redraw=true;
    schedule();
  }).observe(canvas);
  for(const event of ['motionchange','visibilitychange'])document.addEventListener(event,()=>{
    last=0; redraw=true; schedule();
  });
  document.addEventListener('themechange',updatePalette);
  document.fonts.ready.then(()=>{redraw=true;schedule();});
  updatePalette();
}
