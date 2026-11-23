/* The viaduct is laid out in the same world coordinates as the train and the scenery. */
const Rail = (() => {
  const startX = 158, endX = 682;
  const trackY = () => 163;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  function smooth(a, b, x) {
    const u = clamp((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  function pixelLine(ctx, x0, y0, x1, y1, color) {
    if (!Number.isFinite(x0+y0+x1+y1)) return;
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = color;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) return;
      const e = 2 * err;
      if (e >= dy) { err += dy; x0 += sx; }
      if (e <= dx) { err += dx; y0 += sy; }
    }
  }
  // Tint opaque artwork in isolation so lamplight and sky keep their own colours.
  let lightLayer;
  function inDaylight(ctx,s,draw) {
    const dawn=.12*(1-smooth(0,.34,s.p));
    const sunset=.16*smooth(.56,.75,s.p)*(1-smooth(.77,.90,s.p));
    const blue=.43*s.night;
    if(dawn+sunset+blue<.002) {draw(ctx,s);return;}
    if(!lightLayer) {
      const buffer=document.createElement('canvas');
      buffer.width=800;buffer.height=254;
      lightLayer=buffer.getContext('2d');
    }
    const layer=lightLayer;
    layer.clearRect(0,0,800,254);
    layer.save();draw(layer,s);layer.restore();
    layer.save();layer.globalCompositeOperation='source-atop';
    if(dawn+sunset>.001) {
      layer.fillStyle=s.p<.5?'#e4ac8e':'#df915d';
      layer.globalAlpha=dawn+sunset;layer.fillRect(0,0,800,254);
    }
    if(blue>.001) {
      layer.fillStyle='#162c47';layer.globalAlpha=blue;layer.fillRect(0,0,800,254);
    }
    layer.restore();ctx.drawImage(layer.canvas,0,0);
  }
  return { startX, endX, trackY, clamp, smooth, pixelLine, inDaylight };
})();

const RailWorks = (() => {
  const {trackY, pixelLine: line, smooth} = Rail;
  const signalX = 306;
  const terminalApron = 737;
  const tieSpacing = 9, firstTie = 2;
  const lastStationTie = firstTie + tieSpacing * Math.floor((terminalApron - 5 - firstTie) / tieSpacing);
  let roadbed, gravel, sleepers, sleeper, laidTrack;
  function viaduct() {
    const c = document.createElement('canvas');
    c.width = 800; c.height = 254;
    const g = c.getContext('2d');
    const brick = ['#c28465','#d29470','#bb7d60','#d09774'];
    g.save();
    g.translate(0,6); // Set the masonry cornice below the toe of the ballast.
    // Six masonry arches. Each arch has a shaded inner vault and a ring of cut stones.
    for (let x = 273; x < 513; x++) {
      const y = trackY(x), dx = ((x - 273) % 40) - 19.5;
      const v = Math.max(0, 1 - (dx / 16.5) ** 2);
      const height = Math.abs(dx) > 16.5 ? 90 : Math.round(37 - 25 * Math.sqrt(v));
      g.fillStyle = '#905e51'; g.fillRect(x, y + 5, 1, height + 5);
      g.fillStyle = brick[Math.floor((x - 273) / 40) % 4]; g.fillRect(x, y + 5, 1, height);
      if (height < 80) {
        g.fillStyle = '#f3c693'; g.fillRect(x, y + height + 1, 1, 3);
        g.fillStyle = '#ae715b'; g.fillRect(x, y + height + 4, 1, 1);
      } else {
        const k = (x - 273 + 3) % 40;
        g.fillStyle = k < 3 ? '#dfaa7e' : '#ac7260'; g.fillRect(x, y + 26, 1, 63);
      }
      if (x % 13 === 2 && height > 22) {
        g.fillStyle = '#b37b61'; g.fillRect(x, y + 9, 1, 3);
      }
    }
    for (let span = 0; span < 6; span++) {
      const mid = 292.5 + span * 40, y = trackY(mid);
      for (let j = 1; j <= 9; j++) {
        const a = (j / 10) * Math.PI;
        const x = mid + 17 * Math.cos(a);
        const inner = y + 37 - 25 * Math.sin(a);
        line(g,x,inner + 4,x + Math.cos(a) * 2,inner + 1 - Math.sin(a) * 2,'#ab735b');
      }
      const px = Math.round(mid - 20);
      for (let row = 0; row < 7; row++) {
        const by = y + 29 + row * 8;
        g.fillStyle = '#a9715d'; g.fillRect(px - 2, by, 6, 1);
        g.fillStyle = '#d19872'; g.fillRect(px + (row % 2 ? 0 : 2), by + 1, 1, 4);
      }
      g.fillStyle = '#f0c491'; g.fillRect(Math.floor(mid) - 1, y + 11, 4, 4);
    }
    for (let x = 272; x <= 513; x++) {
      const y = trackY(x);
      g.fillStyle = '#784f50'; g.fillRect(x,y + 7,1,2);
      g.fillStyle = '#e7af7b'; g.fillRect(x,y + 5,1,2);
      g.fillStyle = '#a57460'; g.fillRect(x,y + 4,1,1);
    }
    g.restore();
    // Slim green iron parapet on the far side of the bridge.
    line(g,274,trackY(274) - 17,512,trackY(512) - 17,'#506e62');
    for (let x = 274; x < 513; x += 13) {
      g.fillStyle = '#476a60'; g.fillRect(x,trackY(x) - 17,1,10);
    }
    return c;
  }
  function telegraph(g, xs) {
    xs.forEach((x,i) => {
      const y = trackY(x), top = y - 30 + (i % 2) * 4;
      g.fillStyle = '#5c665a'; g.fillRect(x,top,2,y - top + 1);
      g.fillStyle = '#c09a6a'; g.fillRect(x,top + 3,1,16);
      g.fillStyle = '#736e58'; g.fillRect(x - 4,top + 2,10,2);
      for (const d of [-3,4]) {
        g.fillStyle = '#467269'; g.fillRect(x + d,top,2,2);
        g.fillStyle = '#c2d2a5'; g.fillRect(x + d,top - 1,2,1);
      }
      if (!i) return;
      const last = xs[i-1], prevTop = trackY(last) - 30 + ((i-1) % 2) * 4;
      for (let j=last;j<x;j++) {
        const u=(j-last)/(x-last);
        const height=Math.round(prevTop + (top-prevTop)*u + 16*u*(1-u));
        g.fillStyle='#60766a'; g.fillRect(j,height,1,1);
      }
    });
  }
  function drawEarth(g) {
    // The mountain road is compacted ochre earth. A softer verge survives outside the masonry crossing.
    for(let x=0;x<800;x++){
      const y=trackY(x), deck=x>=273 && x<513;
      const top=deck ? -10 : -10+Math.round(0.85*Math.sin(x*.042)+0.45*Math.sin(x*.118));
      const foot=deck ? 9 : 8+Math.round(0.65*Math.sin(x*.053+1));
      g.fillStyle='#aa906f';g.fillRect(x,y+top,1,foot-top+1);
      g.fillStyle='#ccad85';g.fillRect(x,y+top,1,foot-top-1);
      // Broad patches alternate between wheel-worn clay and the softer edge of the path.
      const inset=Math.round(1.5+1.5*Math.sin(x*.046)+Math.sin(x*.016+2));
      g.fillStyle='#d4b78e';g.fillRect(x,y+top+2+inset,1,Math.max(1,6-inset));
    }
    // Stable, unevenly spaced chips of stone, never crosswise bars or a continuous bright rim.
    let seed=0x9e3779b9;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let x=1;x<798;x+=3+Math.floor(random()*15)){
      const y=trackY(x)-8+Math.floor(random()*14), size=random();
      g.fillStyle=size>.82?'#a69778':'#bba07e';
      g.fillRect(x,y,size>.58?3:1,1);
      if(size>.82){g.fillStyle='#e5cc9f';g.fillRect(x,y-1,2,1);}
    }
    for(let x=12;x<799;x+=17+Math.floor(random()*28)){
      if(x>=269 && x<=515)continue;
      const y=trackY(x)+8;
      g.fillStyle='#888a69';g.fillRect(x,y,3,1);
      g.fillStyle='#97a079';g.fillRect(x+1,y-1,1,2);
    }
  }
  function makeTrackLayers() {
    roadbed=viaduct();
    gravel=roadbed.cloneNode();sleepers=roadbed.cloneNode();laidTrack=roadbed.cloneNode();
    const base=roadbed.getContext('2d'), ballast=gravel.getContext('2d');
    const timber=sleepers.getContext('2d'),steel=laidTrack.getContext('2d');
    telegraph(base,[25,127,239]);telegraph(base,[537,626]);
    // A service apron widens beside the platform, giving the crew a place to step aside.
    for(let x=678;x<800;x++){
      const top=trackY()+7, depth=3+Math.min(15,Math.floor((x-678)/3));
      base.fillStyle='#baaa8c';base.fillRect(x,top,1,depth);
      base.fillStyle='#c7b898';base.fillRect(x,top+depth-2,1,2);
      base.fillStyle=x%19===4?'#766f60':'#8e8370';base.fillRect(x,top+depth,1,3);
      if(depth>7 && x%31===8){base.fillStyle='#a5987e';base.fillRect(x,top+4,3,1);}
      if(depth>13 && x%23===11){base.fillStyle='#d1c2a2';base.fillRect(x,top+depth-6,3,1);}
    }
    drawEarth(base);

    const y=trackY();
    // Broad shoulders of crushed stone make the newly graded line stand out from the ochre road.
    ballast.fillStyle='#505b56';ballast.fillRect(0,y-12,terminalApron,23);
    ballast.fillStyle='#8c9486';ballast.fillRect(0,y-12,terminalApron,16);
    ballast.fillStyle='#737d73';ballast.fillRect(0,y+4,terminalApron,5);
    let seed=0x28ad34c7;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const stone=['#606d66','#aab09a','#828a7c','#65716c','#b8baa2'];
    for(let x=0;x<terminalApron;x+=2){
      const back=y-12-Math.round(rand()),toe=y+8+Math.round(rand());
      ballast.fillStyle='#a1a692';ballast.fillRect(x,back,2,2);
      ballast.fillStyle='#606c62';ballast.fillRect(x,toe,2,2);
      for(let row=0;row<4;row++){
        const py=back+2+row*4+Math.floor(rand()*3);
        ballast.fillStyle=stone[Math.floor(rand()*stone.length)];
        ballast.fillRect(x,py,1+Math.floor(2*rand()),1);
      }
    }
    sleeper=document.createElement('canvas');sleeper.width=10;sleeper.height=19;
    const tie=sleeper.getContext('2d'), grain=['#dba877','#bd8659','#9b6949','#825b43','#5a4b40'];
    for(let d=0;d<grain.length;d++)line(tie,5+d,0,d,17,grain[d]);
    tie.fillStyle='#5b493e';tie.fillRect(0,18,5,1);
    tie.fillStyle='#cf9a68';tie.fillRect(1,16,2,1);
    for(let x=firstTie;x<=lastStationTie;x+=tieSpacing)timber.drawImage(sleeper,x-4,y-11);
    // Each rail has a polished running face, a dark web and a narrow rolled foot.
    steel.fillStyle='#d3dfcd';steel.fillRect(0,y-10,terminalApron,2);
    steel.fillStyle='#40534f';steel.fillRect(0,y-8,terminalApron,2);
    steel.fillStyle='#ffe6b4';steel.fillRect(0,y-1,terminalApron,2);
    steel.fillStyle='#4b5f5d';steel.fillRect(0,y+1,terminalApron,2);
    steel.fillStyle='#334843';steel.fillRect(0,y+3,terminalApron,1);
    for(let x=firstTie;x<=lastStationTie;x+=tieSpacing){
      steel.fillStyle='#3f504b';steel.fillRect(x+2,y-7,4,2);
      steel.fillStyle='#a4ada0';steel.fillRect(x+3,y-7,2,1);
      steel.fillStyle='#43534d';steel.fillRect(x-2,y+3,4,2);
      steel.fillStyle='#c1b28e';steel.fillRect(x-1,y+3,2,1);
    }
    // The joints of the far rail are staggered against those nearest the viewer.
    for(let x=34;x<terminalApron;x+=63){
      steel.fillStyle='#748782';steel.fillRect(x+18,y-10,1,2);
      steel.fillStyle='#918e79';steel.fillRect(x,y-1,1,2);
      steel.fillStyle='#798781';steel.fillRect(x-4,y+1,9,2);
      steel.fillStyle='#e0d5af';steel.fillRect(x-3,y+1,1,1);steel.fillRect(x+3,y+1,1,1);
    }
  }

  function layingX(s) {
    const clearance=76;
    return s.engineX+clearance-(Rail.endX+clearance-terminalApron)*smooth(.78,1,s.p);
  }
  function frontX(s) {
    return Math.round(layingX(s));
  }
  function tiePlacement(s) {
    // The boom works one sleeper ahead of the steel. Sharing this continuous
    // position with the machine keeps the transported and installed timbers coincident.
    const position=(layingX(s)+tieSpacing-firstTie)/tieSpacing;
    const index=Math.floor(position);
    const lastX=Math.min(lastStationTie,firstTie+index*tieSpacing);
    return {lastX,nextX:lastX+tieSpacing,phase:position-index,hasNext:lastX<lastStationTie};
  }
  function reveal(g,layer,width) {
    g.drawImage(layer,0,0,width,layer.height,0,0,width,layer.height);
  }
  function railbed(g,s) {
    if (!roadbed) makeTrackLayers();
    g.drawImage(roadbed,0,0);
    const front=Math.min(terminalApron,frontX(s));
    const {lastX}=tiePlacement(s);
    reveal(g,gravel,Math.min(terminalApron,front+15));
    // Adjacent diagonal timbers overlap in x. Stop before the first pixel of the next
    // timber and add the complete last sleeper so its far end stays intact.
    reveal(g,sleepers,lastX+tieSpacing-4);
    g.drawImage(sleeper,lastX-4,trackY()-11);
    const fitting=s.p>0 && s.p<.995;
    reveal(g,laidTrack,fitting?front-7:front);
    if (fitting) {
      // Only the loose end is held a pixel or two high. It beds flat as the hammer lands.
      const hammer=Math.sin((s.engineX-Rail.startX)*.31);
      const lift=1.7*(1-smooth(-.5,.78,hammer));
      for (let i=0;i<7;i++) {
        const x=front-7+i, y=trackY(x)-10;
        g.drawImage(laidTrack,x,y,1,15,x,y-Math.round(lift*i/6),1,15);
      }
      if (hammer>.93 && s.fx.worker>1.13) {
        const x=front+1,y=trackY(x)-2;
        g.fillStyle='#fff1c6';g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3);
      }
    }
  }
  function isClear(s) {
    if (s.fx.signal<2.5 && s.manualSignal!==null) return s.manualSignal;
    return s.engineX>=signalX-55 && s.engineX<signalX+150;
  }
  function beforeSignal(s) {return s.engineX+33<signalX;}
  function signal(g,s) {
    const x=signalX, y=trackY(x)-1;
    const clear=isClear(s);
    const angle = clear ? .60 : -.08;
    const a = s.fx.signal;
    const bounce = a<.65 ? Math.sin(a*24)*Math.exp(-a*6)*.24 : 0;
    const tipX=x+Math.round(Math.cos(angle+bounce)*14),tipY=y-32-Math.round(Math.sin(angle+bounce)*14);
    g.fillStyle='#3f534f';g.fillRect(x-4,y-1,9,3);g.fillRect(x-2,y-30,4,30);
    g.fillStyle='#c4ba92';g.fillRect(x-1,y-28,2,8);g.fillRect(x-1,y-13,2,9);
    g.fillStyle='#253f3d';g.fillRect(x-4,y-36,8,11);
    g.fillStyle='#edcca0';g.fillRect(x-3,y-35,6,1);
    const lamp=clear?'#b8ea90':'#ff9962';
    g.fillStyle=lamp;g.fillRect(x-1,y-32,3,3);
    for(let h=0;h<4;h++) line(g,x+2,y-35+h,tipX,tipY-3+h,h===0?'#ffe1ad':'#ad5142');
    line(g,tipX-3,tipY-4,tipX-3,tipY-1,'#ffe0ac');
    for (let i=0;i<6;i++) {g.fillStyle='#7b8370';g.fillRect(x-4,y-23+i*4,3,1);}
  }
  function hit() {return {id:'signal',x:signalX-6,y:trackY(signalX)-44,w:24,h:42};}
  function feedback(g,s,point) {
    const age=s.fx.track;
    if (age<.8 && point) {
      for(let i=0;i<7;i++) {
        const dx=(i-3)*6.5,dy=-(8+((i*7)%13));
        const x=Math.round(point.x+dx*age),y=Math.round(point.y+dy*age+30*age*age);
        g.fillStyle=i%3?'#ddae70':'#fff1c5';g.fillRect(x,y,age<.3?2:1,1);
      }
    }
  }
  return {railbed,signal,hit,feedback,isClear,beforeSignal,frontX,layingX,tiePlacement};
})();
