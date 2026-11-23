// A short commissioning display for the mountain railway. All times are seconds after arrival.
const RailCelebration = (() => {
  const {smooth, clamp, pixelLine: line, trackY} = Rail;
  const tau=Math.PI*2;
  const palettes={
    gold:['#f2a43c','#ffd46a','#fff4b5'],
    coral:['#eb7186','#ff9f97','#fff0ce'],
    jade:['#36b6ac','#77f2d5','#e7ffd5'],
    star:['#dca866','#ffda80','#fff7ca']
  };
  // The first three shells recede in time for the hand-off. The child's lantern cues the last one.
  const display=[
    {kind:'gold', x:567, y:55, foot:603, lift:.18, bloom:.88, radius:60, life:2.36, count:38, seed:17},
    {kind:'coral',x:704, y:47, foot:663, lift:1.30,bloom:2.08,radius:52, life:2.15, count:27, seed:53},
    {kind:'jade', x:482, y:50, foot:525, lift:2.47,bloom:3.30,radius:59, life:1.95, count:27, seed:24},
    {kind:'star', x:598, y:47, foot:748, lift:6.78,bloom:7.64,radius:47, life:2.28, count:50, seed:78}
  ];
  const echoes=[
    // A delayed second break in the gold shell overlaps the coral crown.
    {kind:'gold',x:562,y:56,foot:567,lift:1.78,bloom:1.78,radius:32,life:1.52,count:22,seed:35},
    {kind:'coral', x:190, y:80, foot:161, lift:.47,bloom:1.20,radius:21,life:1.57,count:16,seed:27},
    {kind:'gold',x:302,y:53,foot:335,lift:1.75,bloom:2.52,radius:28,life:1.61,count:20,seed:69},
    {kind:'jade',x:162,y:54,foot:140,lift:6.96,bloom:7.90,radius:21,life:1.65,count:17,seed:84},
    {kind:'gold',x:621,y:76,foot:635,lift:1.61,bloom:2.23,radius:19,life:1.34,count:16,seed:37},
    {kind:'coral',x:510,y:63,foot:548,lift:7.15,bloom:7.99,radius:26,life:1.64,count:18,seed:92},
    {kind:'gold',x:686,y:36,foot:664,lift:7.39,bloom:8.18,radius:21,life:1.55,count:17,seed:13}
  ];
  const panAt=x=>clamp((x-400)/510,-.75,.75);
  const cues=[{time:0,id:'salute',pan:panAt(694)}];
  for(const item of display) {
    cues.push({time:item.lift,id:'fireworkLift',pan:panAt(item.foot)},
      {time:item.bloom,id:'fireworkBloom',pan:panAt(item.x)});
  }

  function rect(g,x,y,w,h,col) {
    g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function gleam(g,x,y,r,col) {
    x=Math.round(x);y=Math.round(y);
    rect(g,x-r,y,r*2+1,1,col);rect(g,x,y-r,1,r*2+1,col);
    if(r>3)rect(g,x-1,y-1,3,3,col);
  }
  function random(seed) {
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  }
  // Individual embers are fixed at construction; their tails and fall use the same analytic path.
  function buildShell(def) {
    const rng=random(def.seed), sparks=[];
    for(let i=0;i<def.count;i++) {
      let a=(i+.16*(rng()-.5))*tau/def.count, vx,vy;
      if(def.kind==='star') {
        // Sample a five-point outline rather than a round shell recoloured as a star.
        const edge=Math.floor(i/5),blend=(i%5)/5;
        const a0=-Math.PI/2+Math.PI*edge/5, a1=a0+Math.PI/5;
        const r0=edge%2?.47:1,r1=edge%2?1:.47;
        vx=def.radius*((1-blend)*r0*Math.cos(a0)+blend*r1*Math.cos(a1));
        vy=def.radius*((1-blend)*r0*Math.sin(a0)+blend*r1*Math.sin(a1));
      }else{
        const reach=def.radius*(.81+.21*rng());
        vx=Math.cos(a)*reach;
        vy=Math.sin(a)*reach*(def.kind==='jade'?.80:.93);
      }
      sparks.push({vx,vy,off:rng(),size:i%4===0?2:1,phase:rng()*tau});
    }
    return {...def,sparks};
  }
  const shells=[...display,...echoes].map(buildShell);
  function flight(item,u) {
    const ease=1-Math.pow(1-u,1.42), startY=trackY(item.foot)-(item.kind==='star'?25:13);
    return [item.foot+(item.x-item.foot)*ease+Math.sin(Math.PI*u)*(item.foot>item.x?5:-5),
      startY+(item.y-startY)*ease];
  }
  function lift(g,item,t) {
    const u=clamp((t-item.lift)/(item.bloom-item.lift));
    const cols=palettes[item.kind];
    let old=flight(item,u);
    for(let i=1;i<=6;i++) {
      const point=flight(item,Math.max(0,u-i*.035));
      g.globalAlpha=.86*(1-i/8)*smooth(0,.09,u);
      line(g,...old,...point,cols[i<3?2:0]);
      if(i%2===0)rect(g,point[0]+1,point[1]+1,1,1,cols[1]);
      old=point;
    }
    g.globalAlpha=1;
    const head=flight(item,u);
    gleam(g,...head,2,cols[2]);
  }
  function ember(item,p,u) {
    const r=(1-Math.exp(-4.85*u))/(1-Math.exp(-4.85));
    const fall=(item.kind==='jade'?33:item.kind==='star'?11:19)*u*u;
    return [item.x+p.vx*r+(p.off-.42)*4*u*u,
      item.y+p.vy*r+fall];
  }
  const halos=new Map();
  function bloomLight(g,item,age) {
    let sprite=halos.get(item.kind);
    if(!sprite) {
      sprite=document.createElement('canvas');sprite.width=sprite.height=80;
      const c=sprite.getContext('2d'),grad=c.createRadialGradient(40,40,1,40,40,40);
      const rgb={gold:'255,190,99',coral:'255,146,128',jade:'120,224,195',star:'255,211,119'}[item.kind];
      grad.addColorStop(0,'rgba('+rgb+',.44)');grad.addColorStop(.35,'rgba('+rgb+',.24)');
      grad.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=grad;c.fillRect(0,0,80,80);
      halos.set(item.kind,sprite);
    }
    const diameter=Math.round(item.radius*(.48+1.77*smooth(0,.92,age)));
    g.globalAlpha=1-smooth(.13,1.24,age);
    g.drawImage(sprite,Math.round(item.x-diameter/2),Math.round(item.y-diameter/2),diameter,diameter);
  }
  function innerPetals(g,item,age) {
    if(item.radius<32||age<.085||age>1.48)return;
    const u=(age-.085)/1.395, col=palettes[item.kind], n=item.kind==='star'?10:14;
    const r=item.radius*(.29+.19*u)*(1-Math.pow(1-u,4));
    const intensity=1-smooth(.55,1,u);
    for(let j=0;j<n;j++){
      const spin=.12*Math.sin(j*1.83)+.08*u;
      const a=j*tau/n+spin-Math.PI/2;
      const length=r*(j%2?.80:1);
      const xx=item.x+length*Math.cos(a), yy=item.y+length*Math.sin(a)+6*u*u;
      const elbowX=item.x+length*.6*Math.cos(a-.12), elbowY=item.y+length*.6*Math.sin(a-.12)+u*u;
      const tailX=item.x+length*.19*Math.cos(a-.16), tailY=item.y+length*.19*Math.sin(a-.16);
      g.globalAlpha=.64*intensity;line(g,tailX,tailY,elbowX,elbowY,col[0]);
      g.globalAlpha=.95*intensity;line(g,elbowX,elbowY,xx,yy,col[1]);
      if(j%2===0)line(g,elbowX+1,elbowY,xx+1,yy,col[1]);
      rect(g,xx,yy,2,2,col[2]);
    }
    g.globalAlpha=(1-smooth(0,.85,u))*.93;
    gleam(g,item.x,item.y,4,col[2]);
  }
  function fork(g,item,p,age) {
    const u=(age-.62)/1.12;
    if(u<0||u>1||item.radius<30)return;
    const branch=ember(item,p,.32), col=palettes[item.kind];
    const angle=Math.atan2(p.vy,p.vx),gravity=(item.kind==='jade'?17:9)*u*u;
    for(const split of [-.48,.38]){
      const a=angle+split,span=(1-Math.pow(1-u,2.3))*item.radius*.26;
      const xx=branch[0]+Math.cos(a)*span, yy=branch[1]+Math.sin(a)*span+gravity;
      g.globalAlpha=(1-smooth(.52,1,u))*.86;
      line(g,xx-Math.cos(a)*span*.44,yy-Math.sin(a)*span*.44-gravity*.36,xx,yy,col[1]);
      rect(g,xx,yy,2,1,col[2]);
    }
  }
  function starRain(g,item,age) {
    const u=(age-.73)/1.37;
    if(u<0||u>=1)return;
    const col=palettes.star;
    for(let i=0;i<24;i++){
      const a=i*tau/24, rad=item.radius*(i%3===0?.96:.69);
      const x=item.x+rad*Math.cos(a)*(1+.16*u), y=item.y+rad*.69*Math.sin(a)+24*u*u+(i%3)*u*2;
      const tail=3+u*(4+i%5),level=smooth(0,.23,u)*(1-smooth(.64,1,u));
      g.globalAlpha=level*.68;line(g,x-1.5*u,y-tail,x,y,col[0]);
      g.globalAlpha=level;rect(g,x,y,2,1,col[2]);
      if(i%6===0 && u>.31&&u<.65)gleam(g,x,y,2,col[2]);
    }
  }
  function burst(g,item,age) {
    const u=clamp(age/item.life),col=palettes[item.kind], star=item.kind==='star';
    bloomLight(g,item,age);innerPetals(g,item,age);
    if(age<.23) {
      const fade=1-smooth(.035,.23,age);g.globalAlpha=.85*fade;
      gleam(g,item.x,item.y,1+Math.round(3*fade),col[2]);
    }
    item.sparks.forEach((p,i)=>{
      const t=clamp((u-p.off*.018)/(1-p.off*.018));
      const fade=1-smooth(.47+p.off*.16,.86+p.off*.14,t);
      if(fade<=0)return;
      const head=ember(item,p,t);
      // A meandering willow has falling tails. A star has tight points with luminous gaps.
      const tailTime=item.kind==='jade'?.31:star?.10:.235;
      const a=ember(item,p,Math.max(0,t-tailTime)), b=ember(item,p,Math.max(0,t-tailTime*.40));
      if(i%3===0&&!star)fork(g,item,p,age);
      const light=.73+.27*(.5+.5*Math.sin(t*10+p.phase));
      g.globalAlpha=fade*light*.72;line(g,...a,...b,col[0]);
      if(i%3===0 && !star)line(g,a[0]+1,a[1],b[0]+1,b[1],col[0]);
      g.globalAlpha=fade*light*.95;line(g,...b,...head,col[1]);
      if(i%6===0 && !star && t>.23 && t<.63)gleam(g,...head,2,col[2]);
      g.globalAlpha=fade;
      rect(g,head[0],head[1],p.size,1,col[2]);
      if(star && t>.19 && t<.77 && i%5===0)gleam(g,...head,2,col[2]);
      if(item.kind==='coral' && i%4===0 && t>.30 && t<.65){
        // Small brocade breaks open at the tips of the coral peony.
        const q=(t-.30)/.35,root=ember(item,p,.30);
        g.globalAlpha=(1-q)*fade;
        for(let k=0;k<4;k++) {
          const a=p.phase+k*tau/4;
          rect(g,root[0]+Math.cos(a)*q*10,root[1]+Math.sin(a)*q*8+5*q*q,2,1,col[2]);
        }
      }
      if(star && i%5===0 && t>.12 && t<.74) {
        const angle=i*tau/50-Math.PI/2, reach=(1-Math.pow(1-t,2.8))*item.radius*1.32;
        const ex=item.x+Math.cos(angle)*reach,ey=item.y+Math.sin(angle)*reach*.84+t*t*3;
        line(g,ex-Math.cos(angle)*4,ey-Math.sin(angle)*4,ex,ey,col[0]);
        rect(g,ex,ey,2,2,col[2]);
      }
      if(!star && i%2===0 && t>.16 && t<.86) {
        const inner=ember(item,p,t*.7), d=.42+.085*(i%3);
        const fixedX=item.x+(inner[0]-item.x)*d,fixedY=item.y+(inner[1]-item.y)*d+t*t*4;
        const dx=(fixedX-item.x)*.17,dy=(fixedY-item.y)*.17;
        line(g,fixedX-dx,fixedY-dy,fixedX,fixedY,col[1]);rect(g,fixedX,fixedY,2,1,col[2]);
      }
    });
    if(star)starRain(g,item,age);
    g.globalAlpha=1;
  }
  const ripples=[[343,214,8],[382,215,7],[403,217,11],[430,219,8],[449,222,8],[369,226,6],
    [412,228,13],[389,232,9],[436,235,7],[379,240,13],[405,244,10],[352,249,7]];
  function reflection(g,t,bridge) {
    for(const shell of display) {
      const age=t-shell.bloom;
      if(age<0||age>1.42)continue;
      const level=(.82+.18*Math.sin(age*5))*smooth(0,.16,age)*(1-smooth(.26,1.42,age));
      if(bridge){
        g.globalAlpha=.57*level;
        for(let i=0;i<6;i++){
          const cx=292+i*40,base=trackY(cx);
          for(let j=0;j<8;j++){
            const a=(j+2)*Math.PI/12, x=cx+17*Math.cos(a),y=base+44-25*Math.sin(a);
            rect(g,x,y,2,2,palettes[shell.kind][1]);
          }
        }
      }else{
        ripples.forEach(([x,y,w],i)=>{
          const shift=Math.sin(age*3+i)*1.7;
          g.globalAlpha=(.44+i%3*.08)*level;
          rect(g,x+shift,y,Math.round(w*(.5+.5*level)),1,palettes[shell.kind][1]);
          if(i%3===0)rect(g,x+shift+2,y+2,3,1,palettes[shell.kind][2]);
        });
      }
    }
    g.globalAlpha=1;
  }

  function sky(g,s) {
    if(s.p<1 || s.reduced)return;
    const age=s.end;
    g.save();
    reflection(g,age,false);
    for(const shell of shells) {
      if(age<shell.lift||age>shell.bloom+shell.life)continue;
      if(age<shell.bloom) lift(g,shell,age);
      else burst(g,shell,age-shell.bloom);
    }
    g.restore();
  }

  const confetti=(()=>{
    const rng=random(312);
    return Array.from({length:44},(_,i)=>{
      const left=i%2===0,delay=i<10?-.16+.03*(i%5):rng()*.48;
      return {x:left?581:789, y:trackY(left?581:789)-4, delay,
        vx:(left?1:-1)*(7+rng()*31)+(rng()-.5)*14,
        vy:40+rng()*42, life:1.15+rng()*.8,w:i%5===0?3:2,
        color:['#ffd37e','#ee9677','#9bd6b6','#fff1cb'][i%4],n:rng()*tau};
    });
  })();
  function streamers(g,t) {
    for(const body of confetti) {
      const a=t-body.delay;
      if(a<0||a>=body.life)continue;
      const q=a/body.life,x=body.x+body.vx*a+Math.sin(body.n+5*a)*5*q;
      const y=body.y-body.vy*a+37*a*a;
      if(y>=body.y)continue;
      g.globalAlpha=(1-smooth(.66,1,q));
      const flip=Math.cos(body.n+6*a),w=flip>0?body.w:1;
      rect(g,x,y,w,flip>.15?1:2,body.color);
      if(body.w===3)rect(g,x+w-1,y-1,1,1,body.color);
    }
    g.globalAlpha=1;
  }
  // Small fan fountains on the far side of the track are already open on the arrival frame.
  const fountains=[{x:304,scale:.7},{x:494,scale:.56},{x:581,scale:1},{x:789,scale:.87}];
  function fanSalute(g,t) {
    if(t>1.34)return;
    for(const fan of fountains) {
      const y=trackY(fan.x)-4;
      for(let j=-5;j<=5;j++) {
        const u=(t+.27+Math.abs(j)*.027)/1.55;
        const life=1-smooth(.57,1,u);
        if(life<=0)continue;
        const dx=j*(5+Math.abs(j)%3)*fan.scale,vy=(85-(j*j)*1.1)*fan.scale;
        const point=q=>[fan.x+dx*q,y-vy*q+38*q*q];
        const head=point(u),middle=point(Math.max(0,u-.13)),tail=point(Math.max(0,u-.23));
        g.globalAlpha=.82*life;line(g,...tail,...middle,'#eaa367');
        g.globalAlpha=.97*life;line(g,...middle,...head,j%3?'#ffcd7e':'#ffb39b');
        g.globalAlpha=life;rect(g,head[0],head[1],2,1,'#fff3c3');
      }
    }
    g.globalAlpha=1;
  }
  const lamps=[65,110,160,211,259,277,317,357,397,437,477,510,548,587,626,665,704,738];
  function lampsAlongTheLine(g,t,reduced) {
    for(const x of lamps) {
      const bridge=x>=273&&x<513, y=trackY(x)-(bridge?21:15);
      const gate=(738-x)/390;
      const level=reduced?smooth(gate,gate+.85,t):clamp((t+.16-gate)*5);
      if(level<=0)continue;
      g.globalAlpha=level;
      rect(g,x-1,y+1,2,bridge?5:7,'#504e46');
      rect(g,x-2,y-2,5,4,'#655744');rect(g,x-1,y-3,3,1,'#534d42');
      rect(g,x-1,y-1,3,2,'#efac5a');rect(g,x,y-1,1,2,'#fff3be');
      if(!reduced && t-gate<.73){
        g.globalAlpha=level*(1-smooth(.1,.73,t-gate))*.65;
        gleam(g,x,y-1,3,'#ffdc88');
      }
    }
    g.globalAlpha=1;
  }
  function litViaduct(g,t,reduced) {
    // Festoon bulbs under the masonry cornice follow the arches rather than the track line.
    for(let arch=0;arch<6;arch++) {
      const x0=273+arch*40;
      for(let j=0;j<9;j++) {
        const x=x0+3+j*4,q=j/8,y=trackY(x)+13+Math.round(4*Math.sin(q*Math.PI));
        const level=smooth((738-x)/390,(738-x)/390+(reduced?.8:.23),t);
        if(level<=0)continue;
        g.globalAlpha=.74*level;rect(g,x,y,2,1,j%2?'#eebc72':'#fff0ad');
      }
    }
    g.globalAlpha=1;
  }
  function wave(g,t) {
    if(t>2.15)return;
    const x=744-t*390;
    for(let dx=0;dx<34;dx+=2) {
      const at=Math.round(x+dx);if(at<0||at>737)continue;
      const y=trackY(at),shine=1-dx/34;
      g.globalAlpha=shine*.7;
      rect(g,at,y-1,2,1,'#ffdf8c');
      if(dx<14)rect(g,at,y-10,2,1,'#f8e6b3');
    }
    g.globalAlpha=1;
  }
  function ground(g,s) {
    if(s.p<1)return;
    g.save();
    litViaduct(g,s.end,s.reduced);lampsAlongTheLine(g,s.end,s.reduced);
    if(!s.reduced){reflection(g,s.end,true);wave(g,s.end);fanSalute(g,s.end);streamers(g,s.end);}
    g.restore();
  }
  return {sky,ground,cues};
})();
