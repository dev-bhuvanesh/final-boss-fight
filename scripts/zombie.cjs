// Native pixel art. Draw at gameplay resolution with hard edges and fixed swatches.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs');
const W=160,H=176,{sin,cos,round,abs,PI}=Math;
const colors='100f19 271d2b 502838 913a3a bf593b eb9657 ffce89 283539 465749 867952 b8ab73 f3da93 611e29 a82b33 ed5540 ffa455 141922 30313a 51505a 888477 fff3c2'.split(' ').map(s=>parseInt('ff'+s.match(/../g).reverse().join(''),16));
const ink=0, skin=[2,3,5], khaki=[7,8,10], boot=[16,17,19], gore=[12,13,14];
const sheets=[0,1].map(()=>createCanvas(W*12,H*8)),preview=createCanvas(4*W,2*H);
const pixels=new Uint32Array(W*H);
function dot(x,y,k){x=round(x);y=round(y);if(x<1||x>=W-1||y<1||y>=H-1)throw Error('Clipped sprite');pixels[x+y*W]=colors[k]}
function oval(x,y,w,h,k){
 for(let j=-h;j<=h;j++){const r=Math.floor(w*Math.sqrt(1-j*j/(h+.3)**2));for(let i=-r;i<=r;i++)dot(x+i,y+j,k)}
}
function line(x,y,X,Y,k,r=0){
 const n=Math.ceil(Math.max(abs(X-x),abs(Y-y),1));
 for(let i=0;i<=n;i++)oval(x+(X-x)*i/n,y+(Y-y)*i/n,r,r,k)
}
function limb(a,b,r,s,p){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y))||1;
 for(let layer=0;layer<4;layer++)for(let i=0;i<=n;i++){
  const t=i/n,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,w=round(r+(s-r)*t);
  if(layer===0)oval(x,y,w+1,w+1,ink);
  if(layer===1)oval(x,y,w,w,p[0]);
  if(layer===2)oval(x-1,y-1,w-1,w-1,p[1]);
  if(layer===3&&t<.64)dot(x-w+1,y-1,p[2]);
 }
}
function head(x,y,d){
 // Five hand-pixelled views. Mirror only the mask, keeping the growth off-centre.
 const side=d>4?-1:1,v=Math.min(d,8-d),X=n=>x+n*side;
 const blob=(a,b,w,h,k)=>oval(X(a),y+b,w,h,k);
 const mark=(a,b,c,e,k)=>line(X(a),y+b,X(c),y+e,k);
 blob(0,0,9,10,0);blob(0,0,8,9,2);blob(-1,-1,7,8,4);blob(-2,-3,6,5,5);
 blob(-3,-3,4,4,9);blob(-4,-4,2,1,11);
 for(const [a,b,r] of [[3,-6,6],[6,-10,5],[8,-13,3],[2,-10,3]]){
  blob(a,b,r,r,2);blob(a,b,r-1,r-1,12);blob(a-1,b-1,r-2,r-2,13);
  mark(a-2,b-2,a,b-3,5);blob(a+1,b,1,1,3);blob(a,b-1,0,0,14)
 }
 mark(1,-6,6,-10,4);mark(3,-7,4,-8,6);
 if(v>=3){
  mark(-7,0,7,2,1);mark(-6,-1,6,1,8);mark(-3,7,1,2,12);
  if(v===3){blob(7,3,2,4,16);mark(7,0,8,2,10)}
  return
 }
 const center=[0,4,7][v];
 blob(center,3,7,6,1);blob(center,3,6,5,8);
 mark(-8,0,center,2,1);mark(-7,-1,center,1,10);
 for(const a of (v===0?[-4,4]:v===1?[8,1]:[6])){
  const r=v===1&&a===8?3:4;
  blob(a,1,r,4,0);blob(a,1,r-1,3,10);blob(a,1,r-2,2,16);
  blob(a,2,1,1,14);blob(a-1,0,0,0,20)
 }
 const f=[0,6,11][v];
 blob(f,8,5,4,0);blob(f,7,4,3,18);blob(f,9,4,3,16);
 mark(f-3,7,f+2,7,9);mark(f-2,9,f+2,9,7);mark(f-2,11,f+1,11,17)
}
// Interpolate pose keys in frame time, with a pause at each change of direction.
function pose(n,keys){
 for(let i=1;i<keys.length;i++){
  const [start,...a]=keys[i-1],[end,...b]=keys[i];
  if(n<=end){
   const t=(n-start)/(end-start),f=t*t*(3-2*t);
   return a.map((value,k)=>value+(b[k]-value)*f)
  }
 }
}
const brute=process.argv.includes('--brute');
const hide=[2,8,10];
if(brute){
 const earth=['20171e','41252a','653937','875047','ac6550','d58966','ffc392','493a39','74594b','98735a','c29e77','f4d4a1'];
 earth.forEach((hex,i)=>colors[i]=parseInt('ff'+hex.match(/../g).reverse().join(''),16));
}
// Concentric shelves of fungus, with dark seams and a chipped cream rim.
function shelf(x,y,w,h,tilt){
 for(let i=-w;i<=w;i++){
  const f=i/w, top=y+h*(.68*f*f+tilt*f)-h*.6;
  const depth=Math.sqrt(1-f*f)*h;
  line(x+i,top,x+i,top+depth+1,1);
  line(x+i,top,x+i,top+depth*.78,2);
  line(x+i,top,x+i,top+depth*.48,i%4===0?8:9);
  dot(x+i,top, i%5===0?9:10);
  if(i<0 && i%4)dot(x+i,top+1,11)
 }
}
function spores(x,y,r,count){
 for(let i=0;i<count;i++){
  const a=i*2.4,b=r*Math.sqrt(i/count),cx=x+cos(a)*b,cy=y+sin(a)*b;
  const size=i%3+1;
  oval(cx,cy,size+1,size+1,1);oval(cx,cy,size,size,i%4?2:12);
  oval(cx-.5,cy-.7,size-1,size-1,i%4?9:4);dot(cx-1,cy-1,i%4?11:5)
 }
}
function crown(x,y,d){
 const u=sin(d*PI/4),v=cos(d*PI/4);
 oval(x,y,11,12,0);oval(x,y,10,11,2);
 const center=x+u*6;
 if(v>-.5){
  oval(center,y+5,6,6,1);
  for(let i=-3;i<=3;i+=2)line(center+i,y+6,center+i,y+7+(i===1?1:0),10);
  line(center-3,y+10,center+2,y+11,12)
 }
 for(const j of [-1,1]){
  for(let i=0;i<4;i++){
   const xx=x+j*(5+i*.6)+u*2,yy=y+1-i*4+(j<0?0:2);
   oval(xx,yy,6+i,5,2);
   oval(xx-1,yy-1,5+i,4,8);
   shelf(xx,yy,6+i,5+i,-j*.44);
   shelf(xx+j*3,yy-2,4,3,-j*.36);
   line(xx-j*(3+i),yy+2,xx,yy-2,3)
  }
  spores(x+9*j,y+2,3,4)
 }
 spores(x+1,y-11,5,6);
 line(x-1,y-4,x+1,y-10,12);
 if(v<0)shelf(x,y+4,9,6,.1)
}
function carapace(hip,chest,neck,u,v,fall){
 limb(hip,chest,12,16,hide);
 limb(chest,neck,12,9,hide);
 const x=chest.x,y=chest.y;
 for(let i=0;i<5;i++){
  const t=i*.19,xx=x+(hip.x-x)*t,yy=y+(hip.y-y)*t;
  for(const j of [-1,1]){
   shelf(xx+j*(7-i*.6),yy,9-i,6,j*.56);
  }
  if(v>0)line(xx+u*4,yy,xx+u*4-1,yy+3,12,1)
 }
 spores(hip.x-6,hip.y,8,15);
 spores(x+10,y-4,7,10);
 if(v<0)spores(x-6,y+7,7,11);
 if(fall>.7)shelf(hip.x,hip.y,9,5,.3)
}

const crawler = process.argv.includes('--crawler');
function crawl(d,n,action){
 pixels.fill(0);
 const u=sin(d*PI/4),v=cos(d*PI/4),t=action==='walk'?n*PI/12:0;
 const [rear,lunge,rake]=action==='attack'?pose(n,[
  [0,0,0,0],[7,1,0,0],[9,.8,.12,0],[12,0,1,0],[15,0,.72,1],[23,0,0,0]
 ]):[0,0,0];
 const [recoil,fall,spasm]=action==='death'?pose(n,[
  [0,0,0,0],[3,1,0,0],[8,.2,.56,0],[12,0,1,0],[15,0,.88,1],[19,0,1,0],[23,0,1,0]
 ]):[0,0,0];
 const pt=(side,fwd,h)=>({x:80+side*v+fwd*u,y:124+.5*(fwd*v-side*u)-h});
 const flesh=[7,9,11],layers=[];
 const shift=2*sin(t-.6)+6*fall, pull=2*sin(2*t)-5*rear+14*lunge-6*recoil;
 const lift=14+2*cos(2*t)+8*rear+6*lunge+7*recoil-12*fall;
 const waist=pt(-shift*.4,-15+pull*.4,5-2*fall),chest=pt(shift,4+pull,lift);
 const skull=pt(shift+4*fall,13+pull+5*fall,lift+9-8*fall-4*rake);
 if(fall){
  const pool=pt(1,3,0);
  oval(pool.x,pool.y,round(21*fall),round(10*fall),12);
  for(let i=0;i<round(n*.9);i++)oval(pool.x+cos(i*7)*i*1.24,pool.y+sin(i*7)*i*.6,2,1,13)
 }
 // Trailing tissue drags behind the torn waist.
 function trunk(){
  let prev=waist;
  for(let i=1;i<=8;i++){
   const p=pt(4*sin(i*1.4+t*.4)+i*.34,-14-i*2.7+pull*.25,1);
   limb(prev,p,2,1,[1,12,4]);prev=p
  }
  limb(waist,chest,9,11,flesh);
  for(let i=0;i<5;i++){
   const r=i/5,x=waist.x*(1-r)+chest.x*r,y=waist.y*(1-r)+chest.y*r;
   for(const j of [-1,1]){
    line(x+j*v*3,y-j*u,x+j*v*9+u*2,y-j*u*4+v,2,1);
    line(x+j*v*3,y-j*u-1,x+j*v*8+u*2,y-j*u*4+v-1,10)
   }
   oval(x,y,2,1,8);dot(x-1,y,11)
  }
  for(let i=-8;i<=8;i+=2){
   const p=pt(i-shift*.4,-16+pull*.4,5-2*fall);
   oval(p.x,p.y,2,2,2);oval(p.x,p.y,1,1,i%4?13:4)
  }
 }
 layers.push([0,trunk]);
 for(const j of [-1,1]){
  const phase=(t/(2*PI)+(j===1?.5:0))%1;
  const w=Math.max(0,(phase-.6)/.4);
  const reach=phase<.6?30-40*phase:6+24*w*w*(3-2*w);
  const hit=j===1?lunge:0,wind=j===1?rear:0;
  const shoulder=pt(shift+10*j,4+pull,lift);
  const elbow=pt(j*(20+5*fall),reach*.45+pull*.6+10*hit,7+wind*14+hit*10+recoil*4-5*fall);
  const hand=pt(j*(15+5*sin(w*PI)+8*fall)-11*hit,reach+hit*40+wind*3+5*spasm,
   2+sin(PI*w)*8+wind*25+hit*18+recoil*5);
  layers.push([v*5-u*j*15,()=>{
   limb(shoulder,elbow,5,3,flesh);limb(elbow,hand,4,2,flesh);
   oval(shoulder.x,shoulder.y,5,4,8);oval(shoulder.x-1,shoulder.y-1,4,3,10);
   line(elbow.x-2,elbow.y-1,elbow.x+2,elbow.y+1,3);
   oval(hand.x,hand.y,4,3,1);oval(hand.x,hand.y-1,3,2,9);
   for(let k=-2;k<=2;k++){
    const x=hand.x+v*k*1.4,y=hand.y-u*k*.7;
    const len=7-abs(k)+hit*3;
    const X=x+u*len+v*k*1.4,Y=y+v*len*.5-u*k*.7+2-5*wind;
    line(x,y,X,Y,1,1);line(x,y-1,X,Y,9);dot(X,Y,11)
   }
  }])
 }
 layers.push([v<-.6?-2:28,()=>{
  const x=round(skull.x),y=round(skull.y),f=x+round(u*5);
  oval(x,y,10,11,0);oval(x,y-1,9,10,2);
  for(let i=-8;i<=8;i+=2)line(x+i,y-4,x+i-u*4,y+7+cos(i)*3,1,1);
  oval(x,y-2,8,8,8);oval(x-1,y-4,6,5,9);
  if(v<-.6){
   for(let k=-6;k<=6;k+=3)line(x+k,y-7,x+k-2,y+4,2);
   return
  }
  oval(f,y,7,8,7);oval(f-1,y-2,6,6,10);
  line(f-4,y-5,f+2,y-6,11);
  for(const j of [-1,1]){
   if(j*u>.85)continue;
   const eye=f+j*(abs(u)>.85?1:3);
   oval(eye,y,3,2,1);dot(eye+u,y,fall>.5?2:20);
   line(eye-2,y-3,eye+1,y-2,8);
  }
  oval(f+u,y+3,1,1,2);
  const jaw=round(3+2*lunge+rear);
  oval(f+u,y+6,5,jaw+1,2);oval(f+u,y+6,4,jaw,0);
  for(let i=-3;i<=3;i+=2){dot(f+u+i,y+7-jaw,11);dot(f+u+i,y+5+jaw,10)}
  line(f-4,y+5,f-5,y+8,12)
 }]);
 layers.sort((a,b)=>a[0]-b[0]).forEach(l=>l[1]());
 storeFrame(d,n)
}

const leaker=process.argv.includes('--leaker');
const rubber=[21,22,23];
if(leaker){
 for(const hex of ['874120','d99016','ffe477','254234','74d934','cbff70','186471','7deed8'])
  colors.push(parseInt('ff'+hex.match(/../g).reverse().join(''),16))
}
function hood(x,y,d){
 const u=sin(d*PI/4),v=cos(d*PI/4);
 oval(x,y,13,14,0);oval(x,y,12,13,21);oval(x-1,y-2,11,11,22);
 oval(x-3,y-6,7,6,23);oval(x-1,y-4,7,5,22);
 const f=x+u*6;
 if(v<-.5){
  line(x-7,y-6,x+4,y+7,21);line(x-6,y-7,x+5,y+6,23);
  line(x-6,y+6,x+5,y+6,17,1);return
 }
 oval(f,y+1,10,9,0);oval(f,y,9,8,18);oval(f,y,8,7,16);
 oval(f-1,y-3,6,3,27);line(f-6,y-3,f-3,y-5,28);
 // Broken visor and infected jaw
 line(f+3,y-6,f+1,y-2,19);line(f+1,y-2,f+5,y+1,19);
 for(const j of [-1,1]){
  oval(f+j*3,y+1,2,1,25);dot(f+j*3,y+1,26);
  oval(x+j*9,y+7,3,3,1);line(x+j*9-1,y+6,x+j*9+1,y+6,19)
 }
 oval(f+u,y+7,5,4,12);
 for(let i=-3;i<=3;i+=2)line(f+u+i,y+5,f+u+i,y+6,11);
 line(f+u+2,y+8,f+u+2,y+14,25);dot(f+u+2,y+15,26)
}
function suit(hip,chest,neck,u,v,fall){
 limb(hip,chest,10,12,rubber);
 const x=chest.x,y=chest.y;
 line(x,y,hip.x,hip.y,17,1);
 for(const j of [-1,1]){
  line(x+8*j,y-4,hip.x+5*j,hip.y-2,16,1);
  line(x+8*j,y-4,hip.x+5*j,hip.y-2,18)
 }
 line(hip.x-9,hip.y,hip.x+9,hip.y,17,2);
 line(x-9,y+8,x+8,y+8,23,1);
 oval(x+3,y+3,3,3,0);dot(x+3,y+3,25);
 limb(chest,neck,6,6,rubber);
 if(v<.6){
  for(const j of [-1,1]){
   const X=x-10*u+j*5*v,Y=y+5-4*v-j*u*2;
   limb({x:X,y:Y-12},{x:X+fall*10,y:Y+9-10*fall},5,5,boot);
   line(X-2,Y-8,X+fall*7-2,Y+4-7*fall,27,2);
   line(X-3,Y-8,X+fall*7-3,Y+4-7*fall,28);
   line(X-4,Y-4,X+4,Y-4,17,1)
  }
 }
}

const king=process.argv.includes('--king');
if(king){
 for(const hex of ['30263c','5a4960','a78988','e7b996','782626','e34718','ff9624','ffdf65','fffbc3','42313b','887366','bfb397','e9dbb4'])
  colors.push(parseInt('ff'+hex.match(/../g).reverse().join(''),16))
}
const iron=[21,22,23],ash=[30,31,32];
function rivet(x,y){
 oval(x,y,2,2,0);oval(x,y,1,1,22);dot(x-1,y-1,24)
}
function skull(x,y,d){
 const u=sin(d*PI/4),v=cos(d*PI/4),f=x+u*7;
 oval(x,y,12,12,0);oval(x,y-1,11,10,30);oval(x-1,y-3,9,9,31);
 oval(x-3,y-6,6,4,32);
 for(const j of [-1,1]){
  line(x+j*8,y-3,x+j*11,y-13,0,3);
  line(x+j*8,y-3,x+j*11,y-13,22,2);
  line(x+j*10,y-8,x+j*11,y-14,24)
 }
 if(v<-.5){
  for(let k=-2;k<=2;k++)line(x+k*3,y-6,x+k*3,y+7,21,1);
  line(x-8,y+1,x+8,y+1,26);return
 }
 oval(f,y+5,8,8,1);oval(f,y+6,6,6,25);
 for(const j of [-1,1]){
  const X=f+j*4;
  oval(X,y,5,4,0);line(X,y,X+j*2,y-1,26,1);dot(X,y,29);
  line(X-j*2,y-3,X+j*3,y-6,32,1);
  line(X,y+5,X+j,y+9,33,1);
  line(X+j*2,y+9,X+j*4,y+2,22,1)
 }
 line(f-3,y+10,f+3,y+10,28);
 for(let k=-1;k<2;k++)line(f+3*k,y+7,f+3*k,y+13,18)
}
function furnace(hip,chest,neck,u,v,fall,n,action){
 const x=chest.x,y=chest.y;
 limb(hip,chest,13,19,iron);
 for(const j of [-1,1]){
  const a=x+j*12-u*10,b=y-9-j*u*5;
  if(fall<.85){
   line(a,b,a+j*5,b-15+fall*14,0,5);line(a,b,a+j*5,b-15+fall*14,22,4);
   line(a-2,b,a+j*5-2,b-15+fall*14,23);
   oval(a+j*5,b-15+fall*14,6,3,1);oval(a+j*5,b-16+fall*14,4,1,27);
   for(let k=0;k<5;k++){
    const h=(n*2+k*7)%12;
    dot(a+j*5+sin(n+k)*3,b-19+fall*14-h,h>6?26:28)
   }
  }
  line(x+j*17,y-3,hip.x+j*9,hip.y,1,3);
  line(x+j*17,y-3,hip.x+j*9,hip.y,23,1)
 }
 const cx=x+u*5,cy=y+8;
 oval(cx,cy,13,13,0);oval(cx,cy,11,11,25);
 if(fall<.92){
  for(let k=0;k<4;k++)oval(cx,cy+1,9-k*2,round(9-k*2+sin(n*PI/6)),26+k)
 }
 for(const j of [-1,1])for(let i=0;i<4;i++){
  const X=cx+j*(13-i),Y=cy-8+5*i;
  line(X,Y,cx+j*(4+i%2),Y+4,1,2);
  line(X,Y-1,cx+j*(4+i%2),Y+3,v<0?23:32,1);
  dot(X,Y-1,33)
 }
 if(v<0)line(cx,cy-10,cx,cy+10,17,2);
 line(hip.x-11,hip.y,hip.x+11,hip.y,16,3);
 for(const j of [-1,0,1])rivet(hip.x+j*8,hip.y)
}
function gauntlet(a,e,h,j){
 limb(a,e,10,7,j>0?iron:skin);
 oval(a.x,a.y,12,10,0);oval(a.x,a.y-1,11,9,22);
 for(let i=-1;i<=1;i++){
  const x=a.x+i*6,y=a.y-7;
  line(x,y,x+j*4,y-6+i,0,2);line(x,y,x+j*4,y-6+i,32,1);
  rivet(x,a.y+1)
 }
 if(j>0){
  limb(e,h,9,12,iron);
  for(let i=0;i<3;i++){
   const t=i*.25,X=e.x+(h.x-e.x)*t,Y=e.y+(h.y-e.y)*t;
   line(X-7,Y-2,X+7,Y+1,16,2);line(X-7,Y-2,X+7,Y+1,26)
  }
  oval(h.x,h.y,14,12,0);oval(h.x,h.y,13,10,21);
  for(let k=-2;k<=2;k++){
   const X=h.x+5*k,Y=h.y-5+abs(k);
   line(X,Y,X,Y+10,0,2);line(X,Y,X,Y+9,23,1);
   line(X-1,Y+1,X+1,Y+1,28)
  }
 }else{
  limb(e,h,7,5,ash);spores(e.x,e.y,6,10);
  oval(h.x,h.y,7,6,2);
  for(let k=-1;k<3;k++){
   const X=h.x+3*k-1;
   line(X,h.y,X-2,h.y+8,1,2);line(X,h.y,X-2,h.y+8,32,1);
   line(X-2,h.y+8,X,h.y+11,33)
  }
 }
}

function draw(d,n,action){
 pixels.fill(0);
 const walk=action==='walk',attack=action==='attack',dead=action==='death';
 const t=walk?n*PI/12:0,u=sin(d*PI/4),v=cos(d*PI/4);
 const point=(across,forward,h)=>({x:80+v*across+u*forward,y:124+.5*(v*forward-u*across)-h});
 // Wind-up, overhead rake, contact at frame 12, follow-through, recoil.
 const [wind,strike,follow]=attack?pose(n,[[0,0,0,0],[7,1,0,0],[9,.96,.08,0],
  [12,0,1,0],[15,0,.76,1],[19,0,.29,.44],[23,0,0,0]]):[0,0,0];
 // Recoil, knees buckle, back hits the floor, then a small rebound.
 const [kick,drop,fall,bounce]=dead?pose(n,[[0,0,0,0,0],[3,1,.04,.12,0],
  [7,.4,.45,.24,0],[11,0,.93,.44,0],[15,0,1,1,0],[17,0,1,.96,1],
  [20,0,1,1,0],[23,0,1,1,0]]):[0,0,0,0];
 const sway=(brute||king?3.4:2.2)*sin(t-.5)+wind*3-strike*4+fall*5;
 const bob=walk?-1.6*cos(2*t-.7)+.85*sin(t):2*wind-5*strike-2*follow;
 const hipH=42+bob+(brute||king?3*(1-drop):0)-36*drop,hipF=6*strike-9*drop;
 const hip=point(sway,hipF,hipH);
 const lean=6+2*sin(t-.6)-10*wind+15*strike+5*follow-10*kick-29*fall;
 const chestH=hipH+23-4*strike-6*follow-22*fall+3*bounce;
 const chest=point(sway,hipF+lean,chestH);
 const neck=point(sway+1+4*fall,hipF+lean+5-13*fall-5*kick,chestH+8-8*fall);
 const layers=[];
 if(dead && n>10){
  const pool=point(3,-21,0),size=round((n-10)*1.8);
  oval(pool.x,pool.y,size,Math.ceil(size*.43),12);
  for(let i=0;i<size;i++){
   const x=pool.x+sin(i*17)*i,y=pool.y+cos(i*31)*i*.46;
   oval(x,y,i%4,1,i%3?12:13)
  }
 }
 for(const j of [-1,1]){
  const phase=((walk?n/24:.12)+(j===1?.5:0))%1,q=phase*PI*2;
  const w=Math.max(0,(phase-.6)/.4),swingArc=sin(PI*w);
  const travel=walk?(phase<.6?12-40*phase:-12+24*w*w*(3-2*w)-2*sin(2*PI*w)):
    -j*6+drop*(25+j*2)+strike*(j<0?9:0);
  const lift=walk?swingArc**1.6*(j===1?9:4):kick*3+4*bounce;
  const thigh=point(sway+(brute||king?7:4)*j,hipF+2*cos(q),hipH-1);
  const knee=point(((brute||king?10:5)+drop*5)*j,travel*.46+5+lift*.8+drop*3,23+bob*.5+lift*.65-17*drop+3*drop*j);
  const ankle=point(((brute||king?10:5)+drop*9)*j,travel,4+lift);
  const toe=point(((brute||king?12:6)+drop*12)*j,travel+6,2+lift*.6+Math.max(0,1-phase*12)*2);
  layers.push([v*travel-u*5*j-24,()=>{
   if(king){
    limb(thigh,knee,10,8,ash);limb(knee,ankle,8,6,iron);
    limb(ankle,toe,7,7,iron);oval(knee.x,knee.y,8,7,16);
    oval(knee.x,knee.y-1,7,5,22);rivet(knee.x,knee.y);
    for(const k of [-1,0,1])line(toe.x+k*4,toe.y-2,toe.x+k*4,toe.y+3,23,1);
    return
   }
   if(leaker){
    limb(thigh,knee,6,5,rubber);limb(knee,ankle,5,3,rubber);
    line(knee.x-4,knee.y,knee.x+4,knee.y+2,21);
    line(knee.x-4,knee.y+4,knee.x+4,knee.y+6,23,1);
    limb({x:ankle.x,y:ankle.y-7},ankle,4,4,boot);limb(ankle,toe,4,4,boot);return
   }
   if(brute){
    limb(knee,ankle,5,3,hide);limb(thigh,knee,8,6,hide);
    limb(ankle,toe,4,4,hide);
    for(let k=-3;k<=3;k+=2)line(toe.x+k,toe.y+1,toe.x+k+u*2,toe.y+3,10);
    spores(knee.x+j*3,knee.y-5,5,j===1?5:10);
    shelf(knee.x,knee.y,5,4,-.2*j);
    spores(ankle.x+j*2,ankle.y-7,3,4);return
   }
   limb(knee,ankle,3,2,skin);limb(thigh,knee,5,3,khaki);
   for(let i=-3;i<=3;i+=2)line(knee.x+i,knee.y-2,knee.x+i-1,knee.y+1+(i===1?2:0),i===-3?9:7);
   line(knee.x-2,knee.y+4,knee.x,knee.y+5,13);
   limb({x:ankle.x,y:ankle.y-5},ankle,3,3,boot);limb(ankle,toe,3,3,boot);
   line(ankle.x-3,ankle.y-5,ankle.x+2,ankle.y-4,9);line(toe.x-2,toe.y-1,toe.x+1,toe.y-2,18)
  }]);
  const swing=cos(q-.35),reach=12-10*swing+2*j;
  const claw=brute||king||j===1,raise=claw?wind:wind*.35,slash=claw?strike:strike*.48;
  const a=point(sway+(brute||king?15:10)*j,hipF+lean-2*swing+slash*4,chestH-1+j);
  const e=point(sway+((brute||king?21:13)+raise*7+fall*6)*j,reach*.65+slash*30-raise*12-25*fall,
    51+bob-2*swing+raise*21+slash*7-46*fall-12*drop*(1-fall)+kick*8);
  const h=point(sway+((brute||king?23:15)+fall*12)*j-(brute||king?j*(14*slash+6*follow):19*slash+12*follow),reach+5+slash*33-raise*14-32*fall,
    41+bob-5*swing+j*2+raise*(king?32:brute?39:45)+slash*(king?-20:brute?-8:11)-16*follow-37*fall-17*drop*(1-fall)+kick*17+3*bounce);
  layers.push([-u*j*12+v*(5+slash*24)-3*fall,()=>{
   if(king)return gauntlet(a,e,h,j);
   if(leaker){
    limb(a,e,6,4,rubber);
    line(a.x-3,a.y+1,a.x+3,a.y+3,17,1);
    if(j<0){
     limb(e,h,4,3,rubber);oval(h.x,h.y,4,5,16);oval(h.x-1,h.y-2,3,3,18)
    }else{
     limb(e,h,5,6,[24,25,26]);spores(e.x,e.y,5,6);
     oval(h.x,h.y,7,7,1);oval(h.x,h.y,6,6,24);
     for(let i=0;i<5;i++){
      const X=h.x+cos(i*2.4)*4,Y=h.y+sin(i*2.4)*4;
      oval(X,Y,3,3,24);oval(X,Y,2,2,25);dot(X-1,Y-1,26)
     }
     line(h.x+2,h.y+4,h.x+2,h.y+8,25)
    }
    return
   }
   if(brute){
    limb(a,e,8,5,hide);limb(e,h,6,4,hide);
    shelf(a.x,a.y-3,8,6,j*.6);
    spores(a.x+j*3,a.y,6,9);shelf(e.x,e.y-2,6,6,-j*.5);
    oval(h.x,h.y,5,5,2);oval(h.x-1,h.y-1,4,4,8);
    for(let i=-3;i<=3;i+=2){
     const tip=h.y+(6-12*raise)-abs(i)*.5;
     line(h.x+i,h.y,h.x+i+u,tip,1,1);line(h.x+i,h.y-1,h.x+i+u,tip,9)
    }
    return
   }
   limb(a,e,4,2,skin);limb(e,h,3,1,skin);
   oval(a.x,a.y,4,4,8);oval(a.x-1,a.y-2,3,2,10);line(a.x-2,a.y-3,a.x,a.y-4,11);
   line(e.x-2,e.y-2,e.x+1,e.y-4,12);dot(e.x,e.y-4,14);
   oval(h.x,h.y,3,3,1);oval(h.x,h.y,2,2,4);
   for(const i of [-2,0,2]){
    const x=h.x+i,y=h.y+5-10*raise+slash*2-(i===0?0:1),tip=x+u*(1+5*slash)+i*slash;
    line(x,h.y,tip,y,0,1);line(x,h.y,tip,y,5);dot(tip,y,11)
   }
  }])
 }
 layers.push([0,()=>{
  if(king)return furnace(hip,chest,neck,u,v,fall,n,action);
  if(leaker)return suit(hip,chest,neck,u,v,fall);
  if(brute)return carapace(hip,chest,neck,u,v,fall);
  const r=8+round(3*abs(v));limb(hip,chest,7,r,khaki);
  const x=round(chest.x),y=round(chest.y);
  for(const j of [-1,1]){
   line(x+j*(r-3),y-4,x+j*(r-1),y+5,9,1);
   line(x+j*(r-3),y-5,x+j*(r-1),y,11);
  }
  const cx=x+round(u*3);
  for(let i=0;i<12;i++){
   const xx=cx+round((hip.x-cx)*i/18),yy=y+(hip.y-y)*(i+3)/22,ww=[2,4,4,5,4,3,4,3,2,2,1,1][i];
   line(xx-ww,yy,xx+ww,yy,12);
   if(i%3===1)line(xx-ww,yy,xx,yy-1,v>0?6:4);
   if(i%2===0)line(xx+1,yy,xx+ww,yy,13)
  }
  oval(hip.x,hip.y-1,8,3,1);oval(hip.x,hip.y-2,7,2,2);
  if(v>0){oval(hip.x+u*5,hip.y-2,3,2,10);oval(hip.x+u*5,hip.y-2,2,1,2)}
  line(hip.x+2,hip.y,hip.x+3,hip.y+7,12);
  for(const j of [-1,1]){
   line(x+j*6,y+2,x+j*8,y-3,2,1);
   line(x+j*6,y+1,x+j*8,y-4,11);
   line(x+j*8,y-4,x+j*10,y-7,6)
  }
  limb(chest,neck,4,4,skin)
 }]);
 layers.push([40,()=>(king?skull:leaker?hood:brute?crown:head)(round(neck.x+u*3+sin(t-.7)),round(neck.y-6+sin(2*t-1)+6*fall+3*follow),d)]);
 layers.sort((a,b)=>a[0]-b[0]).forEach(l=>l[1]());
 if(dead && n>0 && n<13){
  for(let i=0;i<13;i++){
   const s=point(sin(i*31)*n*2,-n*(1+i%3),Math.max(0,62+n*(i%5)-.76*n*n));
   oval(s.x,s.y,i%2,1,leaker?25:i%3?13:14)
  }
 }
 storeFrame(d,n)
}
const robot=process.argv.includes('--crucible');
if(robot){
 for(const hex of ['18202d','344456','698199','b7cbd3','71351d','d06420','ffaa36','ffe8a6','ff293f','ffefa8'])
  colors.push(parseInt('ff'+hex.match(/../g).reverse().join(''),16))
}
// Chamfered steel plates, tracked in local pixel coordinates.
function plate(p,w,h,c=21){
 for(let y=-h;y<=h;y++){
  const r=w-Math.max(0,abs(y)-h+4);
  line(p.x-r,p.y+y,p.x+r,p.y+y,0);
  if(abs(y)<h)line(p.x-r+1,p.y+y,p.x+r-1,p.y+y,y<2-h?c+3:y<-h/2?c+2:y<h-3?c+1:c)
 }
 for(const j of [-1,1])dot(p.x+j*(w-4),p.y+h-4,23)
}
function mech(d,n,action){
 pixels.fill(0);
 const u=sin(d*PI/4),v=cos(d*PI/4),t=action==='walk'?n*PI/12:0;
 const [sink,tilt]=action==='death'?pose(n,[[0,0,0],[4,.1,-.3],[10,.5,.25],[15,1,1],[18,.88,.87],[23,1,1]]):[0,0];
 const charge=action==='attack'?Math.min(1,n/11,Math.max(0,(17-n)/5)):0;
 const recoil=action==='attack'&&n>=12?Math.max(0,1-(n-12)/5):0;
 const height=60+2*cos(2*t)-46*sink;
 const p=(s,f,h)=>({x:80+s*v+f*u,y:124+(f*v-s*u)*.5-h});
 const layers=[],steel=[21,22,24];
 for(const j of [-1,1]){
  const q=t+(j<0?PI:0),foot=p(j*19,13*cos(q),6+8*Math.max(0,-sin(q)));
  const knee=p(j*(19+12*sink),9+5*cos(q),27-15*sink);
  layers.push([-50-j*u*14+v*cos(q)*12,()=>{
   limb(p(j*10,0,height-15),knee,9,7,steel);
   limb(knee,foot,8,6,steel);plate(foot,12,6);plate(knee,9,8,25);
   line(knee.x-4,knee.y-2,knee.x+4,knee.y-2,1,1);
   for(let i=-1;i<=1;i++)line(foot.x+4*i,foot.y+1,foot.x+4*i,foot.y+4,17)
  }]);
  const shoulder=p(j*(26+6*sink),-2,height+6-3*tilt);
  const barrel=p(j*(28+8*sink),29-10*recoil,height-8+4*charge-6*sink);
  layers.push([v*12-j*u*27,()=>{
   limb(shoulder,barrel,11,8,steel);
   for(let i=0;i<4;i++){
    const a=p(j*27,7+i*4-8*recoil,height-3-i+4*charge);
    oval(a.x,a.y,8,7,16);oval(a.x,a.y-1,7,5,23)
   }
   plate(shoulder,15,13,25);
   for(let i=-1;i<=1;i++)line(shoulder.x+6*i-2,shoulder.y+4,shoulder.x+6*i+2,shoulder.y-3,16,1);
   if(v>-.01){
    oval(barrel.x,barrel.y,10,10,0);oval(barrel.x,barrel.y-1,9,8,23);
    oval(barrel.x+2*u,barrel.y,7,7,16);
    if(!sink)oval(barrel.x+2*u,barrel.y,3+round(3*charge),3+round(3*charge),charge>.85?30:29)
   }
  }])
 }
 layers.push([0,()=>{
  const body=p(0,-5*tilt,height),visor=p(0,12-9*tilt,height+13-12*sink);
  plate(body,25,20);
  for(const j of [-1,1]){
   const vent=p(15*j,-10,height+16-10*sink);
   plate(vent,7,12);
   for(let k=-2;k<=2;k++)line(vent.x-4,vent.y+4*k,vent.x+4,vent.y+4*k,16,1)
  }
  const core=p(0,9,height-3);
  plate(core,17,12,25);
  oval(core.x,core.y,10,10,16);oval(core.x,core.y,8,8,22);
  for(let k=0;k<8;k++){
   const a=PI*k/4+t;
   dot(core.x+7*cos(a),core.y+7*sin(a),24)
  }
  oval(core.x,core.y,5,5,sink>.6?1:29);if(!sink)oval(core.x,core.y,3,3,30);
  plate(visor,15,8);line(visor.x-10,visor.y,visor.x+10,visor.y,16,2);
  if(!sink&&v>-.01)line(visor.x-7+u*3,visor.y,visor.x+7+u*3,visor.y,29,1);
  for(let i=-1;i<=1;i++)line(body.x+6*i-2,body.y+16,body.x+6*i+2,body.y+12,16,1)
 }]);
 layers.sort((a,b)=>a[0]-b[0]).forEach(l=>l[1]());
 if(action==='death')for(let k=0;k<20;k++){
  const age=n-k%9;
  if(age<0||age>14)continue;
  const x=80+sin(k*7)*(14+age*3),y=124-height+cos(k*5)*age*2-age*2;
  const r=round(sin(age*PI/14)*8);
  oval(x,y,r,r,age>9?17:26);if(age<9)oval(x,y,r>>1,r>>1,28)
 }
 storeFrame(d,n)
}

function storeFrame(d,n){
 const ctx=sheets[d>>2].getContext('2d'),im=ctx.createImageData(W,H);new Uint32Array(im.data.buffer).set(pixels);
 ctx.putImageData(im,n%12*W,((d%4)*2+Math.floor(n/12))*H);
 preview.getContext('2d').putImageData(im,d%4*W,Math.floor(d/4)*H);
}
const hunter=process.argv.includes('--hunter')
  ? require('./hunter.cjs')({pixels,colors,dot,line,oval,limb,pose,storeFrame})
  : null;
for(const action of ["walk" ,"attack","death"]){
for(let n=0;n<24;n++){
 for(let d=0;d<8;d++)(hunter || (robot?mech:crawler?crawl:draw))(d,n,action);
 if(process.argv[2] && !process.argv[2].startsWith("--"))fs.writeFileSync(process.argv[2]+'/'+action+String(n).padStart(2,'0')+'.png',preview.toBuffer('image/png'))
}
sheets.forEach((sheet,i)=>fs.writeFileSync('public/assets/'+(hunter?'hunter':robot?'crucible':king?'king':leaker?'leaker':crawler?'crawler':brute?'brute':'zombie')+'/'+action+'-'+(i+1)+'.png',sheet.toBuffer('image/png')));

}
