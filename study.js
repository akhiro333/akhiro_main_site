const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const button = document.querySelector('button');
const hint = document.querySelector('.hint');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let paused = motionPreference.matches;
const W = 560, H = 370;
const glyphs = [];
const ink = document.createElement('canvas');
ink.width = W * 2;
ink.height = H * 2;

function drawSpecimen() {
  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const g = mask.getContext('2d', { willReadFrequently: true });
  g.translate(280, 195);
  function shape(path, color) {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  }
  function curve(path, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.stroke(new Path2D(path));
  }
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    shape('M3 9 Q43 -63 135 -118 Q202 -161 251 -161 Q259 -155 244 -125 Q228 -75 210 -51 Q212 -44 197 -39 Q199 -29 183 -26 Q181 -15 166 -13 Q143 4 100 21 Q58 43 8 35 Z', '#333333');
    shape('M6 19 Q65 -2 153 0 Q183 -2 182 18 Q187 29 175 38 Q180 50 165 54 Q170 67 154 71 Q155 83 140 88 Q132 105 115 102 Q101 104 87 128 Q83 137 83 122 Q81 109 69 108 Q44 104 28 75 Q13 47 6 26 Z', '#494949');
    for (const [x, y] of [[238,-144],[224,-104],[204,-72],[184,-47],[160,-24],[139,-9],[169,18],[153,49],[132,72],[102,92],[77,98]]) {
      curve('M8 20 Q'+(x*.53)+' '+(y*.22-7)+' '+x+' '+y, 2.8, '#efefef');
    }
    curve('M25 1 Q96 -58 144 -85 Q182 -104 225 -122 M62 17 Q110 -10 134 -28', 2, '#aaaaaa');
    for (let i=0;i<11;i++) {
      const x=235-i*6.1, y=-135+i*10.1;
      g.fillStyle='#eeeeee';
      g.beginPath(); g.ellipse(x,y,4+(i%3)*1.3,2.5,-.75,0,Math.PI*2);g.fill();
    }
    curve('M2 -19 Q12 -53 29 -60', 2.2, '#191919');
    g.restore();
  }
  shape('M0 -27 Q10 -23 7 -9 Q15 6 7 28 Q5 62 0 78 Q-5 62 -7 28 Q-15 6 -7 -9 Q-10 -23 0 -27 Z','#070707');
  const pixels = g.getImageData(0,0,W,H).data;
  const stamp = ink.getContext('2d');
  stamp.scale(2,2);
  stamp.font = '7px monospace';
  stamp.fillStyle = '#121210';
  const marks = ['.·:','-/+:','i!1l','rsvx','8%&#@'];
  for (let y=3;y<H;y+=5.6) {
    for (let x=2;x<W;x+=4.4) {
      const k=4*(Math.floor(y)*W+Math.floor(x));
      if (pixels[k+3]<90) continue;
      const hash=Math.abs(Math.sin(Math.floor(x)*91+Math.floor(y)*37)*43758.5453)%1;
      const vein=(Math.sin(x*.18+y*.25)+1)*.09;
      const value=Math.max(0, Math.min(.99,(1-pixels[k]/255)*.84+hash*.28-vein));
      const row=marks[Math.floor(value*marks.length)];
      const char=row[Math.floor(hash*row.length)];
      glyphs.push({x,y,char,hash});
      stamp.fillText(char,x,y);
    }
  }
}
drawSpecimen();

let width, height, scale, cx, cy, ratio;
let pulse = null, raf = 0, last = -Infinity;
let elapsed = 0, previousTime = null;
const angle = -.16;
function resize() {
  const rect = canvas.getBoundingClientRect();
  width = rect.width; height = rect.height;
  ratio = Math.min(2,window.devicePixelRatio || 1);
  canvas.width = Math.round(width*ratio); canvas.height = Math.round(height*ratio);
  scale = Math.min(width*(width<620?.94:.47)/W, height*.53/H);
  cx=width*(width<620?.54:.575); cy=height*(width<620?.51:.48);
  render(performance.now());
}
function render(time) {
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.translate(cx,cy);
  ctx.rotate(angle);
  const breathing=paused?1:.975+.025*Math.cos(elapsed*.0017);
  ctx.scale(scale*breathing,scale);
  ctx.translate(-W/2,-H/2);
  if (pulse && (time-pulse.start)>1050) pulse=null;
  if (!pulse || paused) {
    ctx.drawImage(ink,0,0,W,H);
    return;
  }
  const age=Math.max(0,(time-pulse.start)/1050);
  const strength=Math.pow(1-age,2);
  ctx.font='7px monospace';
  ctx.fillStyle='#121210';
  for (const dot of glyphs) {
    const dx=dot.x-pulse.x,dy=dot.y-pulse.y;
    const distance=Math.hypot(dx,dy);
    const force=Math.max(0,1-distance/160)*strength*(18+dot.hash*63);
    ctx.fillText(dot.char,dot.x+dx/(distance||1)*force,dot.y+dy/(distance||1)*force);
  }
}
function tick(time) {
  raf=0;
  if(previousTime!==null) elapsed+=Math.min(100,time-previousTime);
  previousTime=time;
  if (time-last>=32) {render(time);last=time;}
  if (!paused && !document.hidden) raf=requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(raf);
  previousTime=null; pulse=null;
  button.setAttribute('aria-pressed',String(paused));
  button.setAttribute('aria-label','Freeze motion');
  button.textContent=paused?'Resume motion':'Freeze motion';
  hint.textContent=paused?'Still frame':'↳ move or tap to scatter';
  render(performance.now());
  if(!paused && !document.hidden) raf=requestAnimationFrame(tick);
}
function scatter(e) {
  if(paused) return;
  const rect=canvas.getBoundingClientRect();
  const dx=(e.clientX-rect.left-cx)/scale,dy=(e.clientY-rect.top-cy)/scale;
  let x=W/2+dx*Math.cos(angle)+dy*Math.sin(angle);
  let y=H/2-dx*Math.sin(angle)+dy*Math.cos(angle);
  if(e.type==='pointerdown'){x=Math.max(75,Math.min(W-75,x));y=Math.max(75,Math.min(H-75,y));}
  else if(x<0||x>W||y<0||y>H) return;
  pulse={x,y,start:performance.now()};
}
canvas.addEventListener('pointermove',scatter);
canvas.addEventListener('pointerdown',scatter);
button.addEventListener('click',()=>{paused=!paused;sync();});
motionPreference.addEventListener('change',()=>{paused=motionPreference.matches;sync();});
document.addEventListener('visibilitychange',sync);
new ResizeObserver(resize).observe(canvas);
resize();sync();
