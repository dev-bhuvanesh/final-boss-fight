// Rivet-9: a narrow survey visor, offset radio mast and a recoil-driven gauntlet.
module.exports = ({pixels,colors,dot,line,oval,limb,pose,storeFrame}) => {
  const {sin,cos,PI,round,abs}=Math;
  for(const hex of ['182339','41516a','7c98aa','cedae0','fff8db','8a282c','ff3528','ff964c','f8ca55'])
    colors.push(parseInt('ff'+hex.match(/../g).reverse().join(''),16));
  const alloy=[21,22,24];
  function plate(x,y,w,h,c=21){
    for(let i=-h;i<=h;i++){
      const r=w-Math.max(0,abs(i)-h+3);
      line(x-r,y+i,x+r,y+i,0);
      if(abs(i)<h)line(x-r+1,y+i,x+r-1,y+i,i===1-h?c+3:i<0?c+2:i<h-2?c+1:c)
    }
  }
  function piston(a,b,r){
    limb(a,b,r,r,alloy);
    line(a.x+1,a.y,b.x+1,b.y,21);
    line(a.x-1,a.y,b.x-1,b.y,24);
    oval(b.x,b.y,r+1,r+1,0);oval(b.x,b.y,r,r,23);dot(b.x,b.y,21)
  }
  return function hunter(d,n,action){
    pixels.fill(0);
    const v=cos(d*PI/4),u=sin(d*PI/4),t=action==='walk'?n*PI/12:0;
    const [brace,recoil]=action==='attack'?pose(n,[[0,0,0],[7,1,0],[11,1,0],
      [12,1,1],[15,1,0],[16,1,1],[19,1,0],[20,1,1],[23,0,0]]):[0,0];
    const [drop,fall]=action==='death'?pose(n,[[0,0,0],[4,.06,-.13],[10,.8,.14],
      [15,1,1],[17,.92,.84],[21,1,1],[23,1,1]]):[0,0];
    const p=(s,f,z)=>({x:80+s*v+f*u,y:124-s*u/2+f*v/2-z});
    const h=44+1.8*cos(t*2)-4*brace-38*drop;
    const hip=p(1.5*sin(t),-4*drop,h), chest=p(0,3-28*fall,h+24-22*fall);
    const head=p(0,6-43*fall,h+39-36*fall),layers=[];
    for(const j of [-1,1]){
      const knee=p(j*(6+4*fall),4+6*j*cos(t)+8*drop,23-16*drop);
      const boot=p(j*(7+5*fall),12*j*cos(t)+23*drop,4+7*Math.max(0,j*sin(t)));
      layers.push([-30-u*j*9+v*j*cos(t)*11,()=>{
        piston(hip,knee,4);piston(knee,boot,3);
        plate(knee.x,knee.y,5,5);
        plate(boot.x+2*u,boot.y,6,4);
        line(boot.x-3,boot.y-5,boot.x+3,boot.y-5,23)
      }]);
      const a=p(j*13,3-25*fall,h+22-19*fall);
      const e=p(j*16,6-21*fall,h+7+brace*4-7*fall);
      const hand=p(j*(11-6*brace+12*fall),j>0?21+13*brace-6*recoil-32*fall:11-6*cos(t)-18*fall,
        h+(j>0?10+brace*9+recoil*3: -6+brace*22)-10*fall);
      layers.push([v*11-u*j*17,()=>{
        piston(a,e,3);piston(e,hand,3);
        plate(a.x,a.y,7,6);line(a.x-4,a.y,a.x+4,a.y,29);
        if(j<0){plate(hand.x,hand.y,4,4);return}
        limb(e,hand,6,5,alloy);
        line(e.x,e.y-2,hand.x,hand.y-2,27);
        oval(hand.x,hand.y,5,5,0);oval(hand.x,hand.y,4,4,23);
        oval(hand.x,hand.y,3,3,21);oval(hand.x,hand.y,2,2,27);
        if(recoil>.9){
          oval(hand.x+5*u,hand.y+3*v,7,5,28);
          oval(hand.x+6*u,hand.y+3*v,4,3,25)
        }
      }])
    }
    layers.push([0,()=>{
      piston(hip,chest,5);plate(hip.x,hip.y,9,5);
      for(let i=1;i<=3;i++){
        const x=hip.x+(chest.x-hip.x)*i/4,y=hip.y+(chest.y-hip.y)*i/4;
        line(x-5,y,x+5,y,17,1);line(x-4,y-1,x+4,y-1,23)
      }
      plate(chest.x,chest.y,13,9);
      for(let j of [-1,1])for(let i=0;i<3;i++){
        const X=chest.x+j*10,Y=chest.y-5+i*4;
        line(X,Y,X-j*7,Y+3,21,1);line(X,Y,X-j*7,Y+3,24)
      }
      oval(chest.x,chest.y,3,4,0);
      if(!drop)line(chest.x,chest.y-2,chest.x,chest.y+2,27);
      const mast=p(-11,-2-21*fall,h+34-33*fall);
      line(mast.x,mast.y,mast.x,mast.y-11,21,1);dot(mast.x,mast.y-11,28);
      piston(chest,head,2)
    }]);
    layers.push([35,()=>{
      const x=head.x,y=head.y;
      plate(x,y,10,8);plate(x+u*3,y+6,6,4);
      if(v>-.1){
        const f=x+u*4;
        line(f-8,y,f+8,y,0,2);
        if(!drop){line(f-7,y,f+7,y,27,1);line(f-2+u*4,y,f+2+u*4,y,25)}
        for(let i=-1;i<=1;i++)line(f+i*3,y+5,f+i*3,y+8,21)
      }else for(let i=-1;i<=1;i++)line(x-5,y+i*3,x+5,y+i*3,21)
    }]);
    layers.sort((a,b)=>a[0]-b[0]).forEach(l=>l[1]());
    if(action==='death')for(let i=0;i<15;i++){
      const age=n-i%7;
      if(age<0||age>12)continue;
      const x=chest.x+age*sin(i*7)*2.4,y=chest.y-age*3+age*age*.24+age*cos(i*2);
      line(x,y,x+3*sin(i*7),y+2,age<6?25:28)
    }
    storeFrame(d,n)
  }
}
