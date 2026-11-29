// Each entry has a beat, a half-line pitch and a note shape.
const phrase = [
  [0,2,'open'], [1,4,'note'], [1.55,6,'beam'], [2.06,5,'tie'],
  [2.7,4,'rest'], [3.46,1,'note'], [4.1,3,'beam'], [4.58,2,'tie'],
  [5.17,4,'note'], [5.93,7,'open'], [6.82,4,'rest'], [7.48,7,'beam'],
  [8.03,5,'tie'], [8.72,4,'note'], [9.36,6,'flag'], [10.04,4,'rest'],
  [10.76,3,'note'], [11.45,5,'open']
];

function staff(ctx,w,h,time,ink,accent) {
  const gap = Math.max(11,Math.min(17,w*.026));
  const start = w*.065, end = w*.94;
  const base = x => h*.5 + Math.sin((x/w-.19)*Math.PI)*gap*.32;
  const pitch = (x,n) => base(x)+(4-n)*gap*.5;
  const xOf = t => start + (end-start)*(.036 + t/12*.93);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = .7;
  for (let row=-2; row<=2; row++) {
    ctx.beginPath();
    for (let i=0;i<=64;i++) {
      const x=start+(end-start)*i/64;
      if (i===0) ctx.moveTo(x,base(x)+row*gap);
      else ctx.lineTo(x,base(x)+row*gap);
    }
    ctx.stroke();
  }

  for (const x of [xOf(2.95),xOf(5.46),xOf(9.7),end]) {
    ctx.beginPath(); ctx.moveTo(x,base(x)-gap*2); ctx.lineTo(x,base(x)+gap*2); ctx.stroke();
  }

  const states = phrase.map(([beat,n,kind],i) => {
    const x=xOf(beat), y=pitch(x,n), width=gap*.39, height=gap*.26;
    const u = time === null ? 0 : (time*.83 + i*.71 + (i%3)*.23) % 9;
    const stage = kind==='rest' ? 0 : u>6.6&&u<7.08 ? 1 : u>=7.08&&u<7.82 ? 2 : u>=7.82&&u<8.13 ? 3 : 0;
    const up = n<5 || kind==='beam' || kind==='tie';
    const edge=x+(up ? width*.87 : -width*.87);
    return {x,y,width,height,kind,u,stage,edge,stem:y+(up?-2.75:2.75)*gap};
  });

  ctx.lineWidth = 1;
  for (const [i,note] of states.entries()) {
    const {x,y,width,height,kind,u,stage,edge,stem}=note;
    ctx.fillStyle = ink; ctx.strokeStyle = ink;
    if (kind==='rest') {
      const k=gap*.5;
      ctx.beginPath();
      ctx.moveTo(x-k*.45,y-k*1.9); ctx.lineTo(x+k*.35,y-k*.55);
      ctx.lineTo(x-k*.22,y+k*.13);
      ctx.quadraticCurveTo(x+k*1.39,y+k*.54,x+k*.23,y+k*1.15);
      ctx.quadraticCurveTo(x-k*.51,y+k*1.61,x+k*.49,y+k*1.85);
      ctx.lineWidth=1.8; ctx.stroke(); ctx.lineWidth=1;
      continue;
    }
    if (stage===2) {
      const spread=(u-7.08)/.74;
      ctx.font = `${gap*.72}px Departure, monospace`;
      ctx.globalAlpha = Math.sin((1-spread)*Math.PI*.58)*.93;
      for(let j=0;j<4;j++){
        ctx.fillStyle=j===2 ? accent : ink;
        ctx.fillText(j%2?'+':'.',x-3+(j-1.5)*gap*.56*spread,y+1+Math.sin(j*3.1)*gap*spread);
      }
      ctx.globalAlpha=1;
      continue;
    }
    if(stage===3) continue;
    if(stage===1) {
      const unit=Math.max(1,Math.round(gap*.18));
      for(let j=-2;j<=2;j++) for(let k=-1;k<=1;k++) {
        if(Math.abs(j+k*.7)>2.25) continue;
        ctx.fillRect(x+(j-.4)*unit,y+(k-.55)*unit,unit,unit);
      }
    } else {
      ctx.save(); ctx.translate(x,y); ctx.rotate(-.31);
      ctx.beginPath(); ctx.ellipse(0,0,width,height,0,2*Math.PI,0,true);
      if(kind==='open') ctx.stroke(); else ctx.fill();
      ctx.restore();
    }
    if (u>8.13 && kind!=='rest') ctx.globalAlpha=Math.min(1,.42+(u-8.13)*1.8);
    ctx.beginPath(); ctx.moveTo(edge,y); ctx.lineTo(edge,stem); ctx.stroke();
    if (kind==='beam' && states[i+1]?.stage<2) {
      const next=states[i+1];
      ctx.lineWidth=2.7; ctx.beginPath(); ctx.moveTo(edge,stem); ctx.lineTo(next.edge,next.stem); ctx.stroke(); ctx.lineWidth=1;
    }
    if (kind==='flag') {
      ctx.beginPath(); ctx.moveTo(edge,stem); ctx.quadraticCurveTo(edge+gap*.86,stem+gap*.67,edge+gap*.39,stem+gap*1.4); ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
}

function portrait(ctx,w,h,phase,x,response,ink,accent) {
  const size=Math.min(w*.44,h*.45);
  const turn=.49+.14*Math.sin(phase*.46)+response*(x-.5)*.65;
  ctx.save();
  ctx.translate(w/2,h/2); ctx.rotate(-.32);
  ctx.strokeStyle=ink; ctx.lineWidth=.85;
  for(let row=0;row<5;row++){
    const depth=row/4-.5;
    ctx.beginPath();
    for(let i=0;i<=136;i++){
      const angle=Math.PI*2*i/136;
      const u=size*(.92*Math.sin(angle)+depth*.29*Math.cos(2*angle));
      const v=size*(.58*Math.sin(2*angle+turn+depth*.44)+depth*.38*Math.cos(angle+phase*.17));
      if(i===0)ctx.moveTo(u,v);else ctx.lineTo(u,v);
    }
    ctx.closePath(); ctx.stroke();
  }
  ctx.fillStyle=accent;
  const head=phase*.34;
  ctx.fillRect(size*.92*Math.sin(head)-2,size*.58*Math.sin(2*head+turn)-2,4,4);
  ctx.restore();
}

export function score(motionOn) {
  const plots=[...document.querySelectorAll('.scope canvas, .music-score canvas')].map(canvas=>({
    canvas,ctx:canvas.getContext('2d'),visible:false,w:0,h:0,time:0,
    stereo:canvas.closest('.scope')!==null
  })).filter(p=>p.ctx);
  let frame=0,previous=0,ink,accent,x=.5,target=.5,response=0,pressure=0;
  function schedule() { if(!frame&&!document.hidden) frame=requestAnimationFrame(render); }
  function palette() {
    const css=getComputedStyle(document.documentElement);
    ink=css.getPropertyValue('--ink').trim();
    accent=css.getPropertyValue('--accent').trim();
    schedule();
  }
  function render(now) {
    frame=0;
    if(document.hidden)return;
    if(motionOn()&&previous&&now-previous<30){schedule();return;}
    const dt=previous?Math.min((now-previous)/1000,.05):0;
    previous=now;
    let active=false;
    for(const plot of plots) {
      if(!plot.visible||!plot.w)continue;
      active=true;
      const {ctx,w,h}=plot;
      if(motionOn())plot.time+=dt;
      ctx.clearRect(0,0,w,h);
      if(plot.stereo){
        x+=(target-x)*Math.min(1,dt*9);
        response+=(pressure-response)*Math.min(1,dt*9);
        portrait(ctx,w,h,plot.time,x,motionOn()?response:0,ink,accent);
      } else staff(ctx,w,h,motionOn()?plot.time:null,ink,accent);
    }
    if(active&&motionOn())schedule();
  }
  const intersection=new IntersectionObserver(entries=>{
    for(const entry of entries)plots.find(p=>p.canvas===entry.target).visible=entry.isIntersecting;
    previous=0;
    schedule();
  });
  const resize=new ResizeObserver(entries=>{
    for(const entry of entries){
      const plot=plots.find(p=>p.canvas===entry.target);
      const {width,height}=entry.contentRect;
      const dpr=Math.min(devicePixelRatio||1,2);
      plot.w=width; plot.h=height;
      plot.canvas.width=Math.round(width*dpr); plot.canvas.height=Math.round(height*dpr);
      plot.ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    schedule();
  });
  for(const plot of plots){
    intersection.observe(plot.canvas); resize.observe(plot.canvas);
    if(plot.stereo){
      plot.canvas.addEventListener('pointermove',e=>{
        const box=plot.canvas.getBoundingClientRect();
        target=(e.clientX-box.left)/box.width;
        pressure=1;
      },{passive:true});
      plot.canvas.addEventListener('pointerleave',()=>{pressure=0;});
    }
  }
  document.addEventListener('themechange',palette);
  document.addEventListener('motionchange',()=>{previous=0;schedule();});
  document.addEventListener('visibilitychange',()=>{previous=0;schedule();});
  document.fonts.ready.then(schedule);
  palette();
}
