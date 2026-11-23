const RailActors = (() => {
  const C = {
    ink:'#243f42', deep:'#193136', shadow:'#395653', slate:'#57716b',
    teal:'#216260', jade:'#3c8177', mint:'#82a89a', cream:'#f5db9e',
    ivory:'#fff0c3', gold:'#e8ac4f', brass:'#ba8142', trim:'#985446',
    red:'#ae4c39', verm:'#d26343', light:'#f28a59', wood:'#81523e',
    steel:'#949c87', face:'#e8a673', skin:'#ffd39c', boot:'#344441',
  };
  const R = Math.round;
  const TAU = Math.PI * 2;
  const unit = v => Math.max(0, Math.min(1, v));
  const ease = v => { const u = unit(v); return u*u*(3-2*u); };
  const track = x => Rail.trackY(x);
  const trainScale=1.55, crewScale=1.6;
  // Grow back from the pilot so the crew can keep working ahead of the locomotive.
  // The same map seats the wheels on the rail and locates every moving interaction.
  function trainPoint(s,dx,dy) {
    return {x:R(s.engineX)+33+R((dx-33)*trainScale),y:track(s.engineX)-1+R(dy*trainScale)};
  }
  const takeoffAge=.09, landingAge=.56, hopDuration=.76;
  const hopHeight={worker:17,aligner:15,ballast:17,sleeper:14,flagger:20,postman:16,child:21,driver:3};
  function hop(age,height) {
    if(!(age>=0 && age<hopDuration)) return {lift:0,scale:1};
    if(age<takeoffAge) return {lift:0,scale:1-.22*Math.sin(Math.PI*age/takeoffAge)};
    if(age<landingAge) {
      const u=(age-takeoffAge)/(landingAge-takeoffAge);
      return {lift:R(4*height*u*(1-u)),scale:1+.08*Math.sin(Math.PI*2*u)};
    }
    const u=(age-landingAge)/(hopDuration-landingAge);
    return {lift:0,scale:1-.24*Math.sin(Math.PI*u)*(1-u)};
  }
  function footfall(ctx,s,id,x,y,lift,size=1) {
    const age=s.fx[id];
    if(!(age>=0 && age<hopDuration))return;
    const b=pen(ctx,x,y,1,size);
    if(lift>1){
      const half=lift>9?2:3;
      ctx.save();ctx.globalAlpha=.55;b.r(-half,0,half*2+1,1,C.deep);ctx.restore();
    }
    if(age>=landingAge){
      const u=(age-landingAge)/(hopDuration-landingAge);
      ctx.save();ctx.globalAlpha=1-u;
      for(const side of [-1,1]){
        b.r(side*(3+5*u),-1-3*Math.sin(Math.PI*u),2,1,C.cream);
        b.r(side*(2+3*u),-1-2*Math.sin(Math.PI*u),1,1,C.brass);
      }
      ctx.restore();
    }
  }

  // Every outline, diagonal and moving detail stays on the original pixel grid.
  function pen(ctx, ox=0, oy=0, verticalScale=1, pixelScale=1) {
    ox=R(ox); oy=R(oy);
    const dot = (x,y,w,h,c) => {
      if (w <= 0 || h <= 0) return;
      ctx.fillStyle=c;
      if(verticalScale===1 && pixelScale===1)ctx.fillRect(ox+R(x),oy+R(y),w,h);
      else if(pixelScale!==1) {
        // Round shared pixel boundaries, not widths, so enlarged diagonals stay joined.
        const left=R(R(x)*pixelScale), top=R(R(y)*pixelScale*verticalScale);
        ctx.fillRect(ox+left,oy+top,R((R(x)+w)*pixelScale)-left,Math.max(1,R((R(y)+h)*pixelScale*verticalScale)-top));
      }
      else {
        const top=R(y*verticalScale);
        ctx.fillRect(ox+R(x),oy+top,w,Math.max(1,R((y+h)*verticalScale)-top));
      }
    };
    function line(x,y,xe,ye,c) {
      x=R(x); y=R(y); xe=R(xe); ye=R(ye);
      const dx=Math.abs(xe-x), sx=x<xe?1:-1, dy=-Math.abs(ye-y), sy=y<ye?1:-1;
      let err=dx+dy;
      for (;;) {
        dot(x,y,1,1,c);
        if(x===xe && y===ye) break;
        const e=2*err;
        if(e>=dy){err+=dy;x+=sx;}
        if(e<=dx){err+=dx;y+=sy;}
      }
    }
    // Scanline polygons have crisp edges even on a Canvas2D backend with antialiasing.
    function poly(pts,c) {
      let lo=pts[1],hi=lo;
      for(let j=1;j<pts.length;j+=2){lo=Math.min(lo,pts[j]);hi=Math.max(hi,pts[j]);}
      for(let y=Math.ceil(lo);y<hi;y++){
        const xs=[], scan=y+0.5;
        for(let i=0,k=pts.length-2;i<pts.length;k=i,i+=2){
          const x1=pts[k],y1=pts[k+1],x2=pts[i],y2=pts[i+1];
          if((y1<=scan && scan<y2)||(y2<=scan && scan<y1))xs.push(x1+(scan-y1)*(x2-x1)/(y2-y1));
        }
        xs.sort((a,b)=>a-b);
        for(let j=0;j+1<xs.length;j+=2){
          const l=Math.ceil(xs[j]-.5),r=Math.ceil(xs[j+1]-.5);
          dot(l,y,r-l,1,c);
        }
      }
    }
    return {r:dot,l:line,p:poly};
  }

  function star(b,x,y,c=C.ivory) {
    b.r(x,y-3,1,7,c); b.r(x-1,y-1,3,3,c); b.r(x-3,y,7,1,c);
  }
  function wheel(b,x,y,r,phase,driving=false) {
    const trim=driving?C.trim:C.slate, face=driving?C.red:C.shadow;
    b.r(x-r+2,y-r,r*2-3,r*2+1,C.deep); b.r(x-r,y-r+2,2*r+1,r*2-3,C.deep);
    b.r(x-r+2,y-r+1,2*r-3,r*2-1,trim); b.r(x-r+1,y-r+2,r*2-1,r*2-3,trim);
    b.r(x-r+2,y-r+2,2*r-3,r*2-3,face);
    for(let i=0;i<(driving?4:2);i++) {
      const a=phase+i*Math.PI/(driving?4:2),dx=R(Math.cos(a)*(r-2)),dy=R(Math.sin(a)*(r-2));
      b.l(x-dx,y-dy,x+dx,y+dy,driving?C.brass:C.steel);
    }
    b.r(x-1,y-1,3,3,C.ink); b.r(x,y,1,1,C.cream);
  }
  function smoke(ctx,s) {
    const extra=unit(1-s.fx.whistle/1.65);
    const {x,y}=trainPoint(s,16,-33);
    const cloud=[-5,-2,-3,-2,-3,-4,1,-4,1,-3,4,-3,4,-1,6,-1,6,2,3,2,3,3,-3,3,-3,2,-6,2,-6,0,-5,0];
    const b=pen(ctx);
    function puff(u,i,special) {
      const settling=s.p>=1?ease(s.end/2.4):0;
      const wind=2+u*(62-27*settling)+(special?13*u:0);
      const px=x-wind+Math.sin(5*u+i)*2.4*u;
      const py=y-u*(special?47:39)-Math.sin(7*u+i)*2*u;
      const size=(special?.76:.57)+u*1.45;
      const pts=cloud.map((v,n)=>(n%2?py:px)+v*size);
      ctx.globalAlpha=(1-ease(u))*(special?.95:.81);
      b.p(pts,u<.25?'#c5b691':'#f5ddad');
      if(u<.76) {
        ctx.globalAlpha*=.78;
        b.r(px-2*size,py-2*size,Math.max(1,R(3*size)),Math.max(1,R(size)),C.ivory);
      }
    }
    for(let i=7;i>=0;i--)puff((s.t*.43+i/8)%1,i,false);
    if(extra>0)for(let i=0;i<5;i++) {
      const u=(s.fx.whistle-i*.087)/1.27;
      if(u>=0 && u<1)puff(u,i,true);
    }
    ctx.globalAlpha=1;
  }

  function engine(ctx,s) {
    const b=pen(ctx);
    const ph=(s.engineX-Rail.startX)/(4.5*trainScale);
    // Chassis, russet wheels, eccentric pins and the outside moving connecting rod.
    b.r(-32,-7,56,4,C.deep); b.r(-32,-6,6,2,C.steel);
    const axles=[[-20,-5,5],[-7,-5,5],[6,-6,5]];
    for(const [x,yy,r] of axles)wheel(b,x,yy,r,ph,true);
    wheel(b,19,-5,3,ph); wheel(b,26,-5,3,ph);
    const dx=R(2*Math.cos(ph)),dy=R(2*Math.sin(ph));
    b.l(-20+dx,-5+dy,6+dx,-6+dy,C.deep);
    b.l(-20+dx,-6+dy,6+dx,-7+dy,C.cream);
    for(const [x,yy] of axles)b.r(x+dx,yy+dy-1,1,2,C.steel);
    b.l(6+dx,-6+dy,16,-9,C.steel);
    // Red cab with a pale brass sill and its own tiny engineer.
    b.r(-30,-28,20,19,C.deep); b.r(-29,-26,18,15,C.verm);
    b.r(-28,-25,6,9,C.brass); b.r(-27,-24,5,7,C.ink);
    b.r(-20,-25,8,9,C.cream); b.r(-19,-24,6,7,C.shadow);
    const cabHop=hop(s.fx.driver,hopHeight.driver);
    const driver=pen(ctx,0,-16-cabHop.lift,cabHop.scale);
    ctx.save();ctx.beginPath();ctx.rect(-19,-25,7,10);ctx.clip();
    driver.r(-17,-6,3,4,C.face); driver.r(-18,-6,5,1,C.ink); driver.r(-15,-4,1,1,C.deep);
    driver.r(-18,-2,5,3,C.jade);
    if(cabHop.lift>0)driver.r(-14,-5,2,2,C.skin);
    ctx.restore();b.r(-26,-23,3,1,C.mint);
    b.r(-30,-15,19,1,C.gold); b.r(-29,-13,17,2,C.red);
    b.r(-28,-10,5,1,C.brass); b.r(-29,-8,5,1,C.steel);
    b.r(-32,-30,23,3,C.ink); b.r(-31,-31,20,1,C.shadow); b.r(-31,-28,21,1,C.brass);
    // Segmented enamel boiler, two polished brass domes, black smokebox and pilot.
    b.p([-12,-22,-10,-24,15,-24,18,-22,18,-12,14,-10,-13,-10],C.deep);
    b.r(-11,-22,26,10,C.red); b.r(-9,-23,23,2,C.light);
    b.r(-10,-21,25,3,C.verm); b.r(-10,-15,26,3,C.trim);
    for(const x of [-7,2,11]){b.r(x,-23,2,12,C.brass); b.r(x,-22,1,5,C.cream);}
    b.r(-8,-26,8,3,C.deep); b.r(-7,-28,6,3,C.brass); b.r(-6,-29,4,1,C.gold);
    b.r(-6,-27,3,3,C.gold); b.r(2,-26,5,3,C.brass); b.r(3,-27,3,1,C.cream);
    b.r(-11,-17,27,1,C.cream); b.r(-10,-16,25,1,C.brass);
    b.r(15,-23,8,12,C.ink); b.r(16,-23,2,12,C.slate);
    b.r(21,-21,4,9,C.deep); b.r(22,-20,2,5,C.shadow);
    b.p([11,-33,21,-33,20,-30,18,-28,18,-24,14,-24,14,-29,12,-30],C.deep);
    b.r(11,-33,10,1,C.brass); b.r(14,-31,4,1,C.slate); b.r(15,-29,1,5,C.shadow);
    b.r(21,-27,6,5,C.deep); b.r(23,-26,4,3,C.gold); b.r(25,-26,2,2,C.ivory);
    b.r(-31,-11,58,2,C.ink); b.r(-30,-11,55,1,C.brass);
    b.r(11,-10,10,3,C.shadow); b.r(12,-10,7,1,C.steel);
    b.p([23,-11,27,-11,33,-3,24,-4],C.deep); b.l(26,-10,31,-4,C.steel);
    b.l(24,-10,28,-5,C.slate); b.r(29,-4,4,1,C.brass);
  }

  function headlight(ctx,s) {
    const light=.92*s.night+.26*unit(1-s.fx.whistle/.9);
    if(light<.005)return;
    const {x,y}=trainPoint(s,26,-26),b=pen(ctx,x,y);
    ctx.save();
    ctx.globalAlpha=.09*light;b.p([0,0,51,-5,54,14,0,3],'#ffdf98');
    ctx.globalAlpha=.20*light;b.p([0,0,34,-2,37,8,0,3],C.ivory);
    ctx.globalAlpha=unit(light);b.r(-3,0,5,3,'#fff4c0');
    ctx.restore();
  }

  // The two-pixel lettering stays legible on a narrow screen.
  const balloonDigits = {
    '0':['0110','1001','1001','1001','1001','1001','0110'],
    '1':['0010','0110','1010','0010','0010','0010','0111'],
    '2':['1110','0001','0001','0110','1000','1000','1111'],
    '3':['1110','0001','0001','0110','0001','0001','1110'],
    '4':['1001','1001','1001','1111','0001','0001','0001'],
    '5':['1111','1000','1000','1110','0001','0001','1110'],
    '6':['0111','1000','1000','1110','1001','1001','0110'],
    '7':['1111','0001','0001','0010','0010','0100','0100'],
    '8':['0110','1001','1001','0110','1001','1001','0110'],
    '9':['0110','1001','1001','0111','0001','0001','1110'],
  };
  function bubbleHit(s) {
    // Anchor the tail over the chimney as the digit count and phone magnification change.
    const scale=s.balloonScale || 1, w=R((String(s.percent).length*10+17)*scale), h=R(28*scale);
    const chimney=trainPoint(s,16,-33);
    return {x:chimney.x+R(15*scale)-w,y:chimney.y-11-h,w,h};
  }
  let balloonSprite, balloonValue;
  function progressBalloon(ctx,s) {
    const box=bubbleHit(s), w=String(s.percent).length*10+17;
    if(balloonValue!==s.percent) {
      balloonValue=s.percent;
      if(!balloonSprite) balloonSprite=document.createElement('canvas');
      balloonSprite.width=w; balloonSprite.height=28;
      const ink=balloonSprite.getContext('2d'), b=pen(ink);
      const arrived=s.percent===100;
      const rim=arrived?'#775537':'#394c43', paper=arrived?'#ffe6aa':'#fff4d8';
      const shade=arrived?'#ce984e':'#ddc69a', text='#28483f';
      // One connected stepped outline, including the downturned corner of the tail.
      b.r(3,0,w-6,22,rim); b.r(1,1,w-2,20,rim); b.r(0,3,w,16,rim);
      b.p([w-19,20,w-9,20,w-11,23,w-15,27,w-16,27,w-16,23],rim);
      b.r(3,1,w-6,19,paper); b.r(2,2,w-4,18,paper); b.r(1,3,w-2,16,paper);
      b.r(3,20,w-6,1,shade);
      b.p([w-18,19,w-10,19,w-12,22,w-15,25,w-15,22],paper);
      b.r(4,1,w-8,1,'#fff9e8');
      let left=5;
      for(const char of String(s.percent)) {
        balloonDigits[char].forEach((row,yy)=>{
          for(let xx=0;xx<row.length;xx++) {
            if(row[xx]==='1') b.r(left+2*xx,4+2*yy,2,2,text);
          }
        });
        left+=10;
      }
      // Small open counters give the percent sign a different silhouette from the digits.
      b.r(left,6,4,4,text);b.r(left+1,7,2,2,paper);
      b.l(left+6,6,left,16,text);b.l(left+6,7,left,17,text);
      b.r(left+3,14,4,4,text);b.r(left+4,15,2,2,paper);
    }
    ctx.drawImage(balloonSprite,box.x,box.y,box.w,box.h);
    if(s.p===1 && !s.reduced && s.end<.85) {
      const b=pen(ctx,box.x,box.y), at=3+(box.w-7)*ease(s.end/.85);
      b.r(at-2,0,5,1,C.ivory);
      const ray=Math.round(2*Math.sin(Math.PI*s.end/.85));
      if(ray) b.r(at,-ray,1,1+ray*2,C.ivory);
    }
  }
  function wagon(ctx,s) {
    const b=pen(ctx,-58,0);
    const phase=(s.engineX-Rail.startX)/(3.8*trainScale);
    b.r(18,-7,9,2,C.deep); b.r(20,-7,5,1,C.steel);
    b.r(-24,-9,48,3,C.ink); wheel(b,-15,-4,4,phase); wheel(b,13,-5,4,phase);
    // Cream window frames, timber panels, and a postal envelope with a red wax seal.
    b.r(-26,-26,46,19,C.deep); b.r(-25,-25,44,16,C.jade);
    b.r(-24,-24,42,2,C.cream); b.r(-25,-11,43,2,C.teal);
    for(const wx of [-22,-13]) {
      b.r(wx,-22,7,9,C.brass); b.r(wx,-22,7,1,C.cream);
      b.r(wx+1,-21,5,6,C.ink); b.r(wx+1,-21,4,2,C.mint);
      b.r(wx+2,-19,1,3,C.jade); b.r(wx,-14,7,1,C.cream);
    }
    b.r(-3,-22,15,10,C.teal); b.r(-2,-21,12,8,C.ink);
    b.r(-1,-20,10,6,C.cream); b.l(-1,-20,4,-16,C.brass); b.l(8,-20,4,-16,C.brass);
    b.r(3,-17,3,2,C.verm);
    b.r(13,-23,4,13,C.teal); b.r(14,-22,1,10,C.mint); b.r(16,-17,1,2,C.gold);
    b.r(-24,-12,36,1,C.gold); b.r(-24,-9,42,1,C.mint);
    b.r(-27,-28,48,3,C.ink); b.r(-24,-29,42,1,C.slate); b.r(-26,-26,47,1,C.brass);
    // The courier aims for the little brass receiving hatch in the mail van roof.
    b.r(2,-30,12,2,C.brass); b.r(3,-30,10,1,C.deep);
    b.r(18,-24,1,16,C.ink); b.r(23,-17,1,9,C.brass); b.r(18,-12,6,1,C.brass);
    b.r(18,-8,7,1,C.steel); b.r(20,-6,5,1,C.steel);
    if(s.fx.mail<1.5){
      const u=s.fx.mail/1.5;
      ctx.globalAlpha=1-ease(u);
      star(b,2+u*5,-23-u*16); star(b,-5-u*4,-24-u*9,C.gold);
      ctx.globalAlpha=1;
    }
  }

  // Rasterize at the sprite's native resolution, then enlarge the whole consist in one pass.
  // Integer destinations keep the coupler and wheel rims rigid while the train advances.
  let rollingInk;
  function train(ctx,s) {
    const left=-86,top=-46,width=121,height=47;
    if(!rollingInk) {
      const tile=document.createElement('canvas');
      tile.width=width;tile.height=height;rollingInk=tile.getContext('2d');
      rollingInk.translate(-left,-top);
    }
    rollingInk.clearRect(left,top,width,height);
    wagon(rollingInk,s);engine(rollingInk,s);
    const from=trainPoint(s,left,top),to=trainPoint(s,left+width,top+height);
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(rollingInk.canvas,from.x,from.y,to.x-from.x,to.y-from.y);ctx.restore();
  }

  function station(ctx,s) {
    const x=751, base=track(x)-1, b=pen(ctx,x,base);
    // Shingled alpine sorting house with a timber gable and an open platform.
    b.r(21,-46,6,14,C.ink); b.r(22,-45,4,12,C.red);
    b.r(20,-47,8,2,C.shadow); b.r(22,-41,3,1,C.light);
    b.r(-12,-29,49,27,C.ink); b.r(-11,-28,46,24,C.cream);
    for(let yy=-25;yy<-5;yy+=4)b.r(-10,yy,44,1,'#d8af77');
    b.p([-40,-26,-16,-35,-4,-35,0,-30,-32,-22,-40,-23],C.ink);
    b.l(-39,-26,-16,-34,C.mint); b.l(-37,-24,-14,-32,C.brass);
    b.r(-34,-22,2,22,C.ink); b.r(-33,-21,1,20,C.wood);
    b.l(-33,-15,-26,-23,C.shadow);
    // Low hipped roof behind the projecting gable.
    b.p([-18,-30,-7,-41,27,-41,40,-28,40,-26,-18,-26],C.ink);
    b.p([-14,-30,-5,-39,26,-39,36,-30],C.teal);
    b.p([14,-39,26,-39,36,-30,22,-30],C.shadow);
    for(const xx of [-4,5,14,24])b.l(xx,-38,xx+6,-31,C.jade);
    b.r(-16,-29,53,1,C.brass);
    b.p([-13,-28,1,-45,16,-28,16,-25,-13,-25],C.deep);
    b.p([-10,-28,1,-41,12,-28],C.cream);
    b.l(-11,-29,1,-43,C.mint); b.l(1,-43,14,-29,C.shadow);
    b.r(-3,-34,8,7,C.ink); b.r(-2,-35,6,9,C.ink);
    b.r(-2,-33,6,5,C.ivory); b.r(-1,-34,4,7,C.ivory);
    b.r(0,-33,1,3,C.ink); b.r(0,-31,3,1,C.ink);
    b.r(-11,-26,2,24,C.wood); b.r(11,-26,2,24,C.wood); b.r(33,-26,2,24,C.wood);
    b.r(-8,-22,15,20,C.wood); b.r(-7,-21,13,18,C.teal);
    b.r(-5,-19,9,9,C.ink); b.r(-4,-18,7,7,C.gold); b.r(-1,-18,1,7,C.wood);
    b.r(-4,-15,7,1,C.wood); b.r(3,-9,1,2,C.gold);
    b.r(16,-22,13,12,C.ink); b.r(17,-21,11,10,C.verm);
    b.r(18,-20,9,8,'#a4beb0');
    b.r(22,-20,1,8,C.wood); b.r(18,-17,9,1,C.wood);
    b.r(15,-10,15,2,C.wood);
    // Slatted luggage bench, parcels and cast-iron hanging bell.
    b.r(17,-7,14,2,C.wood); b.r(17,-5,14,1,C.brass);
    b.r(18,-4,2,2,C.ink); b.r(28,-4,2,2,C.ink);
    b.r(-25,-8,8,6,C.wood); b.r(-24,-7,6,4,C.brass); b.r(-22,-8,1,5,C.cream);
    b.r(-28,-5,6,3,C.trim); b.r(-27,-5,4,1,C.light);
    b.r(-38,-3,78,3,C.ink); b.r(-38,-3,76,1,C.cream);
    b.r(-37,0,76,3,C.shadow); b.r(-35,0,3,1,C.steel); b.r(15,0,4,1,C.steel);
    const ring=s.fx.station, swing=ring<1.65?R(3*Math.sin(ring*24)*Math.exp(-2*ring)):0;
    b.r(-32,-25,9,1,C.ink); b.l(-25,-25,-25+swing,-21,C.deep);
    b.r(-27+swing,-21,5,4,C.brass); b.r(-26+swing,-21,2,3,C.gold);
    b.r(-28+swing,-18,7,1,C.cream); b.r(-25+swing,-17,2,1,C.ink);
    if(ring<1.2){
      const u=(ring*2.5)%1;
      for(const dir of [-1,1])b.l(-25+dir*(5+3*u),-22-u,-25+dir*(6+3*u),-20-u,C.gold);
    }
  }
  function stationLight(ctx,s) {
    const light=Rail.smooth(.07,.87,s.night);
    if(!light)return;
    const b=pen(ctx,751,track(751)-1);
    ctx.save();
    ctx.globalAlpha=.18*light;
    b.p([15,-10,30,-10,35,-4,20,-4],'#ffb867');
    ctx.globalAlpha=light;
    b.r(18,-20,4,3,'#ffe7a1');b.r(23,-20,4,3,'#ffd282');
    b.r(18,-16,4,4,'#ffc56f');b.r(23,-16,4,4,'#ffdb91');
    b.r(-4,-18,3,3,'#ffdb94');b.r(0,-18,3,3,'#ffe6ad');
    b.r(-4,-14,3,3,'#ffc178');b.r(0,-14,3,3,'#ffd18a');
    ctx.restore();
  }
  const crew = [
    {id:'worker', offset:-16, dock:721, row:9, dockRow:17, dir:1, phase:0,
      coat:'#b74e38', light:'#ef8d54', trousers:'#30635c', hat:'#d7a34e', trim:'#ffe2a1'},
    {id:'aligner', offset:13, dock:735, row:-9, dockRow:-12, dir:-1, phase:1.2,
      coat:'#44697b', light:'#72a3a6', trousers:'#314a56', hat:'#d4a464', trim:'#f9d295'},
    {id:'ballast', offset:36, dock:767, row:11, dockRow:21, dir:-1, phase:2.8,
      coat:'#a95745', light:'#df8a5e', trousers:'#505c52', hat:'#e6c387', trim:'#fff0c3'},
    {id:'sleeper', offset:0, dock:777, row:-2, dockRow:-12, dir:-1, phase:4.1,
      coat:'#526c4c', light:'#a3ac61', trousers:'#424e41', hat:'#b86645', trim:'#ef9b63'},
    {id:'flagger', offset:142, dock:790, row:5, dockRow:16, dir:-1, phase:5.4,
      coat:'#d9a24c', light:'#f6d488', trousers:'#38595c', hat:'#286459', trim:'#92baa2'},
  ];
  // One supply run refills several crane strokes. Stop on the last complete return trip.
  const lastSupplyRun=Math.floor((Rail.endX-Rail.startX)/34)*34;
  function supplyPhase(distance) {return (Math.min(distance,lastSupplyRun)/34)%1;}
  function toRack(u) {return ease((u-.16)/.34)*(1-ease((u-.62)/.31));}
  const terminalFront=RailWorks.layingX({engineX:Rail.endX,p:1});
  function cartPoint(s) {
    const front=RailWorks.layingX(s), dock=ease((s.p-.62)/.38);
    const x=front+101+(781-(terminalFront+101))*dock;
    return {x,y:track(x)+6-13*dock};
  }
  function crewPosition(s,m) {
    const front=RailWorks.layingX(s), dock=ease((s.p-.62)/.38);
    const y=track(front)+m.row+(m.dockRow-m.row)*dock;
    const distance=s.engineX-Rail.startX;
    if(m.id==='sleeper') {
      const cart=cartPoint(s), rack=RailMachines.rackPoint(s), trip=toRack(supplyPhase(distance));
      const x=cart.x+8+(rack.x+12-cart.x-8)*trip;
      const finish=ease((distance-lastSupplyRun)/Math.max(1,Rail.endX-Rail.startX-lastSupplyRun));
      return {x:x+(m.dock-x)*finish,y};
    }
    const stride=m.id==='worker'?0:1.6*(Math.sin(distance*.39+m.phase)-Math.sin(m.phase));
    return {x:front+m.offset+(m.dock-terminalFront-m.offset)*dock+stride*(1-dock),y};
  }
  function spikeDriver(b,s,at,m,pose) {
    const {x,y}=at, f=s.fx.worker;
    const walk=s.p<1?Math.sin((s.engineX-Rail.startX)*.49):0;
    const stroke=(1+Math.sin((s.engineX-Rail.startX)*.31))/2;
    const working=f>=1.13 && s.p<.995;
    const shoulder=uniform(b,m,walk,working?stroke*.94:0);
    if(f<1.13){
      arm(b,m,shoulder,6,-16+Math.sin(f*18)*2,1);
      if(f<.46)star(b,5+f*4,-16-f*7,C.cream);
    }else if(working){
      // Steady the tamper with the near hand; drive the spike with the other.
      const grip=RailMachines.tamperHandle(s), spike=RailWorks.layingX(s);
      const gripX=(grip.x-x)/crewScale,gripY=(grip.y-y)/(crewScale*pose.scale);
      b.l(shoulder.x-2,shoulder.y,gripX-2,gripY+4,m.coat);
      b.l(gripX-2,gripY+4,gripX,gripY,C.face); b.r(gripX,gripY,2,1,C.cream);
      const strikeX=(spike-x)/crewScale, strikeY=(track(spike)-1-y)/crewScale;
      const hx=-2+(strikeX+2)*stroke+2*Math.sin(stroke*Math.PI),hy=-25+(strikeY+25)*stroke;
      const wristX=4+3*stroke,wristY=-16+8*stroke;
      arm(b,m,shoulder,wristX,wristY,stroke*4-2);
      b.l(wristX-1,wristY+2,hx,hy,C.wood); b.l(wristX,wristY+1,hx,hy-1,C.brass);
      b.l(hx-2,hy-1,hx+2,hy+1,C.ink); b.l(hx-2,hy-2,hx+2,hy,C.steel);
      b.r(hx-2,hy-2,2,2,C.cream);
      if(stroke>.94){b.r(hx+2,hy+1,2,1,C.gold); b.r(hx+4,hy-1,1,1,C.ivory);}
    }else{
      b.l(1,-9,4,-9,C.verm); b.l(4,-9,5,-12,C.skin);
      b.l(4,-3,6,-15,C.wood); b.r(6,-15,6,3,C.verm); b.r(7,-14,4,1,C.gold);
    }
  }
  // World-space feet stay at rail height. Silhouettes vary with the actual load on the tool.
  function uniform(b,m,gait,bend) {
    const lean=R(bend*4),down=R(bend*5),hip=-6+R(bend*2), shoulder=-12+down;
    const step=R(gait*2);
    b.l(0,hip,-2-step+lean,-4,m.trousers);b.l(-2-step+lean,-4,-3-step,-2,m.trousers);
    b.l(2,hip,3+step+lean,-4,C.deep);b.l(3+step+lean,-4,3+step,-2,C.deep);
    b.r(-4-step,-2,4,2,C.boot); b.r(2+step,-2,4,2,C.ink);
    b.p([-3,hip+1,-2+lean,shoulder,1+lean,shoulder-1,3+lean,shoulder+1,3,hip+1],m.coat);
    b.r(-1+lean,shoulder,3,2,m.light); b.r(0,hip-2,3,3,m.trousers);
    b.l(-2+lean,shoulder+1,1,hip-1,m.light); b.r(0,hip-1,2,1,C.brass);
    b.r(-1+lean,shoulder-5,5,5,C.deep); b.r(lean,shoulder-5,4,4,C.face);
    b.r(3+lean,shoulder-4,2,2,C.skin); b.r(3+lean,shoulder-4,1,1,C.deep);
    const brim=shoulder-6;
    b.r(-3+lean,brim,7,2,m.hat); b.r(-2+lean,brim-2,5,2,m.hat);
    b.r(-1+lean,brim-2,3,1,m.trim); b.r(-2+lean,brim+1,8,1,C.ink);
    return {x:lean+1,y:shoulder+1};
  }
  function arm(b,m,shoulder,hx,hy,elbow) {
    const ex=shoulder.x+2,ey=shoulder.y+elbow;
    b.l(shoulder.x,shoulder.y,ex,ey,m.coat);
    b.l(shoulder.x,shoulder.y+1,ex,ey+1,m.light);
    b.l(ex,ey,hx,hy,C.face); b.r(hx,hy,2,2,C.skin);
  }
  function pryBar(b,m,w) {
    // Hold the steel toe against one timber, then lift and step it to the next one.
    const u=w.ties.phase, reposition=ease((u-.64)/.36);
    const worldToe=w.ties.lastX+9*reposition;
    const toeX=(worldToe-w.x)/crewScale*m.dir*w.working+8*(1-w.working);
    const toeY=((track(worldToe)-6-w.y)/crewScale*w.working-Math.sin(Math.PI*reposition)*3)/w.hop.scale;
    const push=ease(u/.32)*(1-ease((u-.44)/.29))*w.working;
    const load=Math.min(1,push+.65*w.reply);
    const handX=1+5*load, handY=-16+7*load;
    const shoulder=uniform(b,m,w.gait,load*.85);
    b.l(handX-2,handY-3,toeX,toeY,C.ink); b.l(handX-1,handY-3,toeX+1,toeY,C.steel);
    b.r(toeX-2,toeY-1,4,2,C.slate); b.r(toeX-1,toeY-2,3,1,C.cream);
    arm(b,m,shoulder,handX+2,handY+2,3);
    b.r(handX-1,handY-2,2,2,C.face);
  }
  function flyingGravel(b,age,force) {
    if(age<0||age>1)return;
    for(let i=0;i<4;i++){
      const q=unit((age-i*.045)/.86);
      if(q<=0||q>=1)continue;
      const x=11+(7+i*1.6)*q;
      const y=-11*(1-q)-Math.sin(q*Math.PI)*(4.6+i*1.2)*force;
      b.r(x,y,i===1?2:1,1,i%2?'#f9d599':'#717866');
    }
  }
  function shovel(b,m,w) {
    const u=((w.distance/28+.18)%1), angle=u*TAU;
    const reach=(.5+.5*Math.cos(angle))*w.working;
    const scoop=(.5-.5*Math.cos(angle))*w.working;
    const bx=5+w.working*(4+5*Math.sin(angle-.7));
    const by=-1-12*scoop-5*w.reply;
    const handleX=bx-10+4*scoop,handleY=by-13+13*scoop;
    const shoulder=uniform(b,m,w.gait,reach*.95);
    b.l(handleX,handleY,bx,by,C.wood); b.l(handleX,handleY-1,bx,by-1,C.brass);
    b.p([bx-2,by-1,bx+1,by-3,bx+5,by-1,bx+3,by+2,bx,by+2],C.ink);
    b.r(bx,by-1,4,2,C.steel); b.r(bx+1,by+1,2,1,C.cream);
    arm(b,m,shoulder,(bx+handleX)*.5,(by+handleY)*.5,3);
    b.r(handleX+1,handleY,2,2,C.skin);
    if(w.working>.6)flyingGravel(b,(u-.37)/.5,1);
    flyingGravel(b,(w.age-.12)/.56,1.5);
  }
  function beam(b,x,y) {
    b.r(x-6,y-1,13,3,'#694b37'); b.r(x-6,y-1,12,1,'#e4b783');
    b.r(x-5,y,7,1,'#b27d4f'); b.r(x+4,y,2,1,'#d19b63');
  }
  function supplyCart(ctx,s) {
    const {x,y}=cartPoint(s), b=pen(ctx,x,y,1,crewScale);
    b.l(-6,-4,6,-4,C.ink);
    for(const dx of [-5,5]){
      b.r(dx-2,-4,5,3,C.ink);b.r(dx-1,-5,3,5,C.ink);b.r(dx,-3,1,1,C.brass);
    }
    b.r(-9,-7,18,3,C.teal); b.r(-9,-7,18,1,C.cream);
    b.l(8,-6,13,-10,C.steel); b.r(11,-11,4,2,C.wood);
    beam(b,0,-9);beam(b,0,-12);
    const u=supplyPhase(s.engineX-Rail.startX);
    // The reserve behind the visible two boards feeds upward while the porter returns.
    if(u>=.82 || u<=.05)beam(b,0,-12-3*(u<=.05?1:ease((u-.82)/.18)));
    b.r(-9,-14,2,9,C.ink); b.r(7,-15,2,9,C.ink); b.r(7,-15,1,5,C.brass);
  }
  function timber(b,m,w) {
    // Lift from the wheeled store, walk towards the feed tray, then return empty-handed.
    const u=supplyPhase(w.distance), trip=toRack(u), handing=ease((u-.47)/.11);
    const carrying=u>.05 && u<.615;
    const cart=w.cart, rack=w.rack;
    const x=(cart.x+(rack.x-cart.x)*trip-w.x)*m.dir/crewScale;
    const lift=ease((u-.05)/.13)*(1-ease((u-.47)/.14));
    // At either end the board meets a physical surface. Between them it follows the porter's jump.
    const handLoad=ease((u-.05)/.1)*(1-ease((u-.47)/.14));
    const resting=(cart.y-15*crewScale)*(1-trip)+rack.y*trip-w.y;
    const y=(resting+(1-handLoad)*w.hop.lift)/(crewScale*w.hop.scale)-4*lift;
    const bend=carrying? .82*(1-lift)*(1-handing):.22;
    const shoulder=uniform(b,m,w.gait,bend*w.working-.18*w.reply);
    if(carrying)beam(b,x,y-3*w.reply);
    const left=carrying?x-2:2+w.reply*3;
    const top=carrying?y+1-3*w.reply:-8-8*w.reply;
    arm(b,m,shoulder,left,top,3);
    b.l(shoulder.x+1,shoulder.y+1,left+4,top+1,m.coat);
    b.r(left+3,top,2,2,C.face);
  }
  function pennant(b,m,w) {
    // Hold a low signal on the pickup, then sweep the flag upright for the set-down.
    const lower=ease((w.ties.phase-.10)/.34)*(1-ease((w.ties.phase-.65)/.28));
    const swing=lower*7*w.working+Math.sin(w.time*11)*4.8*w.reply;
    const shoulder=uniform(b,m,w.gait,lower*.25*w.working);
    const tipX=6+swing,tipY=-23+lower*9*w.working+Math.abs(w.reply*swing)*.3;
    b.l(3,-5,tipX,tipY,C.wood);b.r(tipX,tipY-1,1,2,C.gold);
    const flap=Math.sin(w.time*6.4)*1.5;
    b.p([tipX+1,tipY,tipX+5,tipY-1,tipX+9,tipY+flap,tipX+7,tipY+2+flap,tipX+9,tipY+4+flap,tipX+4,tipY+4,tipX+1,tipY+5],'#246952');
    b.l(tipX+1,tipY,tipX+5,tipY-1,'#b9d27c');
    b.l(tipX+1,tipY+2,tipX+6,tipY+1,'#e4d38b');
    arm(b,m,shoulder,4+swing*.39,-12+lower*4,2);
    const palm=6+5*lower*w.working;
    b.l(-1,-10,palm-2,-12+lower*3,m.light); b.r(palm-2,-13+lower*3,3,2,C.skin);
    b.r(-3,-8,2,4,C.verm);
  }
  const crewTools={aligner:pryBar,ballast:shovel,sleeper:timber,flagger:pennant};
  function worker(ctx,s) {
    supplyCart(ctx,s);
    const ties=RailWorks.tiePlacement(s), front=RailWorks.layingX(s);
    const cart=cartPoint(s), rack=RailMachines.rackPoint(s), distance=s.engineX-Rail.startX;
    const working=1-ease((s.p-.945)/.055);
    for(const m of crew) {
      const p=crewPosition(s,m), age=s.fx[m.id]??Infinity;
      const pose=hop(age,hopHeight[m.id]*crewScale);
      footfall(ctx,s,m.id,p.x,p.y,pose.lift,crewScale);
      ctx.save();ctx.translate(R(p.x),R(p.y)-pose.lift);ctx.scale(m.dir,1);
      const b=pen(ctx,0,0,pose.scale,crewScale);
      if(m.id==='worker')spikeDriver(b,s,p,m,pose);
      else {
        const reply=age<.95?Math.sin(Math.PI*age/.95):0;
        const gait=Math.sin(distance*.47+m.phase)*working;
        crewTools[m.id](b,m,{x:p.x,y:p.y,time:s.t,distance,age,working,reply,gait,ties,front,cart,rack,hop:pose});
      }
      ctx.restore();
    }
  }
  function crewHits(s) {
    const w=R(12*crewScale);
    return crew.map(m=>{
      const {x,y}=crewPosition(s,m);
      const pose=hop(s.fx[m.id],hopHeight[m.id]*crewScale), h=R(20*pose.scale*crewScale);
      return {id:m.id,x:R(x)-Math.floor(w/2),y:R(y)-pose.lift-h,w,h:h+2};
    });
  }
  function postPos(s) {
    const moving=s.p>=1, e=s.end;
    const exit=moving?ease((e-.35)/.74):0, travel=moving?ease((e-.68)/4.82):0;
    const step=trainPoint(s,-36,-7),depart=step.x+4*exit;
    const x=depart+(747-depart)*travel;
    const y=step.y+(track(x)+4-step.y)*exit;
    return {x,y,travel,exit};
  }
  function postman(ctx,s) {
    const {x,y,travel,exit}=postPos(s), f=s.fx.postman??Infinity, pose=hop(f,hopHeight.postman);
    const walk=exit>0&&travel<1?Math.sin(travel*TAU*9):0;
    const greet=unit(1-f/.9);
    footfall(ctx,s,'postman',x,y,pose.lift);
    const b=pen(ctx,x,y-pose.lift,pose.scale);
    b.l(-1,-5,-2-2*walk,-1,C.deep); b.l(1,-5,1+2*walk,-1,C.ink);
    b.r(-3-2*walk,-1,3,1,C.wood); b.r(2*walk,-1,3,1,C.wood);
    b.r(-2,-9,5,5,C.teal); b.r(-2,-11,5,3,C.jade);
    b.r(-1,-10,2,1,C.cream); b.r(0,-9,1,2,C.gold);
    b.l(-2,-9,2,-6,C.brass); b.r(-3,-7,3,3,C.wood); b.r(-3,-7,3,1,C.gold);
    b.r(-1,-15,4,5,C.wood); b.r(0,-14,3,4,C.skin); b.r(3,-13,1,1,C.face);
    b.r(2,-14,1,1,C.deep); b.r(-2,-16,5,2,C.teal); b.r(-3,-14,7,1,C.ink);
    b.r(-2,-15,5,1,C.brass);
    const handing=s.p>=1?ease((s.end-4.9)/.6):0;
    const ay=-8-2*greet+handing, ax=3+handing;
    b.l(1,-10,ax,ay,C.jade); b.r(ax,ay,2,1,C.skin);
  }
  function child(ctx,s) {
    const x=757, y=track(x)+2;
    const hasMail=s.p>=1 && s.end>=5.5;
    const wave=(!hasMail && s.p>.47)?(1+Math.sin(s.t*4.8))/2:0;
    const pose=hop(s.fx.child,hopHeight.child);
    footfall(ctx,s,'child',x,y,pose.lift);
    const b=pen(ctx,x,y-pose.lift,pose.scale);
    b.r(-3,-1,3,1,C.deep); b.r(1,-1,3,1,C.deep);
    b.r(-2,-4,2,3,C.teal); b.r(1,-4,2,3,C.teal);
    b.p([-1,-10,2,-10,4,-4,-3,-4],C.red);
    b.r(-3,-5,6,1,C.verm); b.r(-2,-10,5,2,C.cream); b.r(2,-9,3,2,C.gold);
    b.r(-3,-14,5,4,C.wood); b.r(-3,-13,4,3,C.skin); b.r(-3,-12,1,1,C.deep);
    b.r(-3,-15,5,2,C.red); b.r(-4,-14,7,1,C.verm); b.r(0,-16,2,1,C.gold);
    const ay=hasMail?-9:-8-4*wave;
    b.l(-2,-9,-4,ay,C.red); b.r(-5,ay-1,2,2,C.skin);
  }
  function childHandOffset(age) {
    const pose=hop(age,hopHeight.child);
    return -pose.lift-10*(pose.scale-1);
  }
  function delivery(ctx,s) {
    if(s.p<1 || s.end<.35 || s.end>=6.6)return;
    const post=postPos(s), pose=hop(s.fx.postman,hopHeight.postman);
    const greet=unit(1-(s.fx.postman??Infinity)/.9), reach=ease((s.end-4.9)/.6);
    const a={x:post.x+4+reach,y:post.y-pose.lift+(-10-2*greet+reach)*pose.scale};
    const b={x:752,y:track(757)-9+childHandOffset(s.fx.child)};
    // The envelope goes from hand to hand even if just one of them is in the air.
    const u=ease((s.end-5.30)/.30), mail=pen(ctx,a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u-Math.sin(Math.PI*u)*2);
    mail.r(0,0,5,3,C.brass);mail.r(0,0,5,2,C.cream);mail.r(2,1,1,1,C.verm);
  }

  // Both flights join a moving perch. The blend has zero slope at each end,
  // so the tit already has the van's horizontal speed when its toes touch.
  function birdPosition(s) {
    const hatch=trainPoint(s,-50,-30),roofX=hatch.x-10,roofY=hatch.y;
    if(s.p<.47){
      const u=unit((s.p-.12)/.35), m=ease(u), arc=Math.sin(Math.PI*u)**2;
      return {
        x:75+(roofX-75)*m,
        y:129+(roofY-129)*m-42*arc+Math.sin(3*Math.PI*u)*3*arc,
        flying:Math.min(1,arc*7),
      };
    }
    const u=unit((s.p-.57)/.15), m=ease(u), arc=Math.sin(Math.PI*u)**2;
    return {
      x:roofX+(594-roofX)*m,
      y:roofY+(125-roofY)*m-88*arc+Math.sin(3*Math.PI*u)*2*arc,
      flying:Math.min(1,arc*7),
    };
  }
  function bird(ctx,s) {
    const at=birdPosition(s), b=pen(ctx,at.x,at.y);
    const age=s.fx.bird??Infinity;
    const reply=age<1.2 ? Math.sin(Math.PI*unit(age/1.2))**.65 : 0;
    const spread=Math.max(at.flying,reply);
    const wing=Math.sin(s.t*17), lift=spread*(wing*.5+.5);
    const breeze=Math.sin(s.t*4)*(1-spread)+Math.sin(s.t*9)*spread;
    // Forked blue-grey tail, black crown, pearl cheek and red wool scarf.
    b.p([-2,-5,-9,-8,-6,-4,-9,-5,-7,-2,-2,-2],C.ink);
    b.l(-7,-6,-3,-4,C.mint);
    if(spread>.1){
      const tipX=1+spread*7, tipY=-5-spread*(3+6*(1-lift));
      b.p([0,-4,2,-7,tipX,tipY,tipX-1,tipY+3,3,-3],C.teal);
      b.l(2,-6,tipX-1,tipY+1,C.mint);
    }
    b.p([-5,-6,-2,-8,3,-7,4,-5,3,-2,0,-1,-3,-2,-5,-4],C.deep);
    b.r(-4,-5,7,2,C.gold); b.r(-3,-3,6,1,C.cream);
    b.r(-1,-2,3,1,C.ivory);
    if(at.flying<.9){b.r(-2,-1,1,2,C.wood); b.r(1,-1,1,2,C.wood); b.r(2,0,1,1,C.wood);}
    b.p([0,-8,1,-10,5,-10,7,-8,7,-5,4,-4,1,-5],C.deep);
    b.r(2,-9,3,1,C.slate); b.r(3,-7,3,2,C.ivory);
    b.r(5,-8,1,1,C.ivory); b.r(6,-8,1,1,C.deep);
    const open=s.p>.49&&s.p<.54 || reply>.82;
    b.r(7,-7,3,1,C.brass); b.r(7,open?-5:-6,2,1,C.gold);
    const scarfY=-5+R(breeze*(1+spread));
    b.l(-1,-6,-4,scarfY,C.red); b.l(-4,scarfY,-7,scarfY-1,C.verm);
    b.r(1,-6,4,1,C.red); b.r(2,-5,2,1,C.light);
    // The nearer wing folds to a small striped patch while the feet are planted.
    const wx=-5-spread*5, wy=-5-lift*10+(spread-lift)*5;
    b.p([0,-6,-3,-6,wx,wy,wx+1,wy+3,-3,-2,0,-3],C.ink);
    b.l(-2,-5,wx+1,wy+1,C.jade); b.r(-3,-4,2,1,C.cream);
    if(age<.65){
      const q=age/.65;
      ctx.globalAlpha=1-ease(q);
      for(let i=0;i<2;i++)b.l(9+q*4+i*3,-10-q*2-i,11+q*4+i*3,-11-q*2-i,C.cream);
      ctx.globalAlpha=1;
    }
    // Use the roof line as a mask: as soon as a letter crosses the slot it is inside.
    if(s.p>=.545)return;
    const drop=unit((s.p-.50)/.045);
    const ex=R(at.x+10), ey=R(at.y-4+10*drop*drop), mail=pen(ctx,ex,ey);
    ctx.save();
    if(drop>0){
      ctx.beginPath(); ctx.rect(ex-8,0,18,trainPoint(s,-50,-30).y); ctx.clip();
    }
    mail.r(-4,-2,9,6,C.wood); mail.r(-3,-2,7,5,C.gold);
    mail.r(-3,-2,7,1,C.ivory);
    mail.l(-3,-1,0,1,C.brass); mail.l(4,-1,1,1,C.brass);
    mail.r(0,0,2,2,C.verm);
    ctx.restore();
  }
  function lantern(ctx,s) {
    if(s.p<1||s.end<6.05)return;
    const u=Math.max(0,s.end-6.6), fade=ease((s.end-6.05)/.55);
    const rise=1-Math.exp(-u*.36);
    const x=753-28*rise+3.0*Math.sin(u*1.03)*rise;
    const hand=childHandOffset(s.end<6.6?s.fx.child:s.childAgeAtRelease);
    const y=track(757)-11-77*rise+2.1*Math.sin(u*1.46)*rise+hand*(1-rise);
    const b=pen(ctx,x,y);
    ctx.globalAlpha=fade*(.12+.04*Math.sin(s.t*3.6));
    b.p([-11,-5,-6,-11,6,-11,12,-5,12,5,6,11,-6,11,-11,5],'#ffe290');
    ctx.globalAlpha=fade;
    b.p([0,-8,3,-4,7,-3,5,1,5,4,1,5,-2,5,-4,2,-7,-2,-3,-4],C.brass);
    b.p([0,-7,2,-3,6,-2,3,0,4,3,0,2,-3,4,-3,0,-5,-2,-2,-3],C.gold);
    star(b,0,-1,C.ivory); b.r(-2,5,5,1,C.wood);
    b.l(0,6,Math.sin(u*3.1)*2,10,C.verm); b.r(Math.sin(u*3.1)*2,10,2,1,C.gold);
    if(u>.12){
      for(let i=0;i<5;i++){
        const phase=(u*.43+i*.2)%1;
        const k=4+phase*14, a=i*2.2+phase;
        ctx.globalAlpha=fade*(1-phase);
        b.r(Math.cos(a)*k,4+Math.sin(a)*k,1,2,C.ivory);
      }
    }
    ctx.globalAlpha=1;
  }

  function castShadows(ctx,s) {
    const tilt=Rail.clamp((.44-s.p)/.4,-1,1);
    const reach=R(12*tilt);
    if(s.night>.99)return;
    ctx.save();ctx.globalAlpha=.24*(1-s.night);
    const b=pen(ctx);
    for(const member of crew) {
      const {x,y}=crewPosition(s,member);
      b.p([x-3,y,x+4,y-1,x+reach*crewScale+5,y+2,x+reach*crewScale+1,y+4,x+reach*crewScale-3,y+3],'#384248');
    }
    for(const dx of [-73,-45,-20,-7,6,19,26]){
      const {x}=trainPoint(s,dx,0),y=track(x)+1;
      b.l(x-1,y,x+reach*.7+2,y+2,'#344041');
    }
    ctx.restore();
  }
  function movingActors(ctx,s) {
    RailMachines.draw(ctx,s); smoke(ctx,s); train(ctx,s);
    postman(ctx,s); child(ctx,s); delivery(ctx,s); worker(ctx,s); bird(ctx,s);
  }
  function draw(ctx,s) {
    ctx.save();
    Rail.inDaylight(ctx,s,station);stationLight(ctx,s);castShadows(ctx,s);
    Rail.inDaylight(ctx,s,movingActors);headlight(ctx,s);
    lantern(ctx,s);progressBalloon(ctx,s);
    ctx.restore();
  }
  function hits(s) {
    const m=postPos(s),bird=birdPosition(s);
    const pHop=hop(s.fx.postman,hopHeight.postman), cHop=hop(s.fx.child,hopHeight.child);
    return [
      ...crewHits(s),
      {id:'bird',x:bird.x-11,y:bird.y-17,w:25,h:19},
      {id:'postman',x:m.x-5,y:m.y-pHop.lift-18*pHop.scale,w:11,h:18*pHop.scale+1},
      {id:'child',x:751,y:track(757)+2-cHop.lift-18*cHop.scale,w:12,h:18*cHop.scale+1},
      {id:'driver',...trainPoint(s,-21,-27),w:R(11*trainScale),h:R(13*trainScale)},
      {id:'mail',...trainPoint(s,-85,-31),w:R(48*trainScale),h:R(32*trainScale)},
      {id:'whistle',...trainPoint(s,-32,-35),w:R(65*trainScale),h:R(36*trainScale)},
      {id:'station',x:711,y:track(751)-51,w:81,h:56},
    ];
  }
  return {draw,hits,bubbleHit,trainPoint,landingAge,hopDuration};
})();
