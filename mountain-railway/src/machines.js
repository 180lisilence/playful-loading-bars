/* A crawler laying sleepers and a two-tine tamper. Dimensions are in landscape pixels. */
const RailMachines = (() => {
  const {trackY, smooth, clamp, pixelLine} = Rail;
  const color = {
    ink:'#283e3c', shadow:'#43534c', olive:'#797453', steel:'#91a094', shine:'#d6d6b5',
    ochre:'#ab732f', yellow:'#e3a949', sun:'#f7cf77', rust:'#995840', red:'#bf5e40',
    wood:'#8e6448', grain:'#c19869', darkWood:'#66503d', cab:'#416765', glass:'#79a29a'
  };
  const lerp=(a,b,u)=>a+(b-a)*u;
  const rawFront=RailWorks.layingX;
  const firstFront=rawFront({engineX:Rail.startX,p:0});
  const plantScale=1.55;
  const craneX=s=>Math.round(rawFront(s)+42-15*smooth(.77,1,s.p)+2*smooth(.25,2.65,s.end));
  const tampX=s=>Math.round(rawFront(s)+4);
  const craneBase=s=>trackY(craneX(s))+3;
  const rackPoint=s=>({x:craneX(s)+Math.round(12*plantScale),y:craneBase(s)+Math.round(-22*plantScale)});
  const tamperHandle=s=>({x:tampX(s)+Math.round(-9*plantScale),y:trackY(tampX(s))+Math.round(-9*plantScale)});

  function sprite(width,height) {
    const c=document.createElement('canvas');c.width=width;c.height=height;
    return c.getContext('2d');
  }
  const craneSprite=sprite(65,61), tamperSprite=sprite(34,34);
  function stamp(g,art,x,y,originX,originY) {
    g.save();g.imageSmoothingEnabled=false;
    g.drawImage(art.canvas,x-Math.round(originX*plantScale),y-Math.round(originY*plantScale),
      Math.round(art.canvas.width*plantScale),Math.round(art.canvas.height*plantScale));
    g.restore();
  }

  function rect(g,x,y,w,h,fill) {
    g.fillStyle=fill;
    g.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function link(g,x,y,xx,yy,col) {
    pixelLine(g,x,y,xx,yy,col);
  }
  // This counter advances exactly when a finished wooden sleeper replaces the hoisted one.
  function dropCount(s) {
    return Math.floor((RailWorks.tiePlacement(s).lastX-2)/9);
  }
  const tampPhase=s=>(rawFront(s)-firstFront)/6;
  const tampBeat=s=>Math.floor(tampPhase(s));

  // Hoist travel uses the same continuous lay distance as the track. At the cycle seam
  // the empty hook starts at the previous target, exactly where the loaded hook released.
  function rig(s,cx,by) {
    const tie=RailWorks.tiePlacement(s);
    const prev={x:tie.lastX+.5,y:trackY(tie.lastX)-2.5};
    const next={x:tie.nextX+.5,y:trackY(tie.nextX)-2.5};
    const rack=rackPoint(s);
    const u=tie.phase;
    if(!tie.hasNext) {
      const release=smooth(0,11,rawFront(s)+9-tie.lastX);
      return {x:lerp(prev.x,cx-11,release),y:lerp(prev.y,by-38,release),grip:0,
        loaded:false,turn:0};
    }
    // The hook lifts empty, travels over the rack, closes onto a timber, then swings
    // back and lowers with the sleeper turning into the gauge of the track.
    const returning=smooth(.085,.325,u);
    const outward=smooth(.56,.845,u);
    const x=u<.45?lerp(prev.x,rack.x,returning):lerp(rack.x,next.x,outward);
    let y;
    if(u<.33) y=lerp(prev.y,rack.y-13,smooth(0,.19,u));
    else if(u<.48) y=lerp(rack.y-13,rack.y,smooth(.33,.44,u));
    else if(u<.64) y=lerp(rack.y,rack.y-10,smooth(.50,.64,u));
    else if(u<.81) y=lerp(rack.y-10,next.y-27,smooth(.64,.81,u));
    else y=lerp(next.y-27,next.y,smooth(.81,.988,u));
    const grip=u<.48?smooth(.415,.465,u):1-smooth(.976,1,u);
    return {x,y,grip,loaded:u>=.46,turn:smooth(.63,.955,u)};
  }

  function crawler(g,cx,by,s,tie) {
    const x=Math.round(cx), y=Math.round(by);
    const wear='#4e5a50';
    // Continuous caterpillar track, sprockets and moving tread plates.
    rect(g,x-17,y-13,34,5,color.ink);rect(g,x-15,y-15,30,9,color.ink);
    rect(g,x-16,y-13,32,5,color.olive);rect(g,x-14,y-14,28,7,wear);
    for(let i=-12;i<=12;i+=6){
      rect(g,x+i-2,y-12,5,4,color.ink);rect(g,x+i-1,y-13,3,5,color.steel);
      rect(g,x+i,y-11,1,2,color.ochre);
    }
    const advance=Math.floor(craneX(s)/plantScale)%5;
    for(let i=-15+advance;i<14;i+=5) {
      rect(g,x+i,y-8,3,1,color.steel);rect(g,x+i+1,y-14,2,1,'#aea98c');
    }
    // Counterweight, rotating deck, driver's glazing and top-mounted warning beacon.
    rect(g,x-16,y-18,34,4,color.ink);rect(g,x-15,y-18,31,2,color.ochre);
    rect(g,x-15,y-21,8,4,color.ink);rect(g,x-14,y-21,6,3,color.red);
    rect(g,x-13,y-20,4,1,'#eaa66c');
    rect(g,x-9,y-31,14,14,color.ink);rect(g,x-8,y-30,12,11,color.yellow);
    rect(g,x-7,y-29,10,7,color.cab);rect(g,x-7,y-29,9,2,color.glass);
    rect(g,x-5,y-28,1,5,'#a5b7a1');
    rect(g,x-2,y-27,3,2,'#d3ab78');rect(g,x-2,y-28,4,1,color.shadow);
    rect(g,x-3,y-25,4,2,color.ochre);
    rect(g,x+2,y-23,2,1,color.sun);rect(g,x-5,y-21,8,2,color.ochre);
    for(let i=0;i<3;i++)link(g,x-14+i*3,y-20,x-13+i*3,y-18,color.sun);
    rect(g,x-9,y-32,15,2,color.sun);rect(g,x-10,y-33,15,1,color.ink);
    rect(g,x-7,y-21,3,1,color.ink);rect(g,x,y-22,2,4,color.ochre);
    const age=s.fx.crane;
    const flash=age<1.2?Math.sin(age*32)>0:s.p<1 && (s.t%2.4)<.23;
    rect(g,x-7,y-35,3,2,flash?'#ffe692':color.ochre);
    if(flash && age<1.2) {
      rect(g,x-10,y-35,2,1,'#fff0ae');rect(g,x-6,y-38,1,2,'#fff0ae');
      rect(g,x-2,y-36,1,1,'#fff0ae');
    }
    // Rear saddle carries real spare timber up above the road surface.
    rect(g,x+4,y-18,18,2,color.ink);
    const count=tie.hasNext && tie.phase<.46?3:2;
    for(let i=0;i<count;i++){
      rect(g,x+6+i%2,y-19-2*i,13,2,color.darkWood);
      rect(g,x+6+i%2,y-19-2*i,11,1,i%2?color.grain:'#ad8057');
    }
    rect(g,x+5,y-23,1,5,color.steel);rect(g,x+19,y-23,2,5,color.shadow);
  }

  function jibTip(s,tie) {
    const fold=smooth(.2,2.5,s.end);
    const lift=tie.hasNext?Math.sin(Math.PI*tie.phase)**2:0;
    return {x:-37+fold*21,y:-49-fold*5-lift*2};
  }
  function crane(ctx,s) {
    const worldX=craneX(s),worldY=craneBase(s),target=rig(s,worldX,worldY);
    const cx=40,by=57,g=craneSprite;
    g.clearRect(0,0,g.canvas.width,g.canvas.height);
    // The hook follows the track and the timber rack in world coordinates.
    const r={x:cx+(target.x-worldX)/plantScale,y:by+(target.y-worldY)/plantScale};
    const clicked=s.fx.crane;
    const pivot={x:cx+13,y:by-38};
    // A trussed, luffing jib reaches over the whole cycle so the pulley can
    // traverse from stored timber to the work face without moving the cab.
    const tie=RailWorks.tiePlacement(s),jib=jibTip(s,tie),tip={x:cx+jib.x,y:by+jib.y};
    const lineY=x=>lerp(pivot.y,tip.y,clamp((pivot.x-x)/(pivot.x-tip.x)));
    link(g,cx+4,by-18,cx+8,by-45,color.ink);
    link(g,cx+5,by-18,cx+9,by-45,color.yellow);
    link(g,cx+7,by-19,pivot.x,pivot.y,color.ink);
    link(g,cx+8,by-19,pivot.x+1,pivot.y,color.ochre);
    link(g,cx+9,by-44,pivot.x,pivot.y,color.shadow);
    link(g,cx+9,by-45,tip.x,tip.y-1,color.steel);
    link(g,pivot.x,pivot.y-2,tip.x,tip.y-2,color.ink);
    link(g,pivot.x,pivot.y-1,tip.x,tip.y-1,color.sun);
    link(g,pivot.x,pivot.y+2,tip.x,tip.y+1,color.ochre);
    for(let i=0;i<8;i++){
      const a=lerp(tip.x,pivot.x,i/8),b=lerp(tip.x,pivot.x,(i+1)/8);
      link(g,a,lineY(a)+1,b,lineY(b)-2,i%2?color.ochre:color.yellow);
    }
    rect(g,tip.x-1,tip.y-2,3,4,color.ink);rect(g,tip.x,tip.y-1,1,1,color.shine);
    crawler(g,cx,by,s,tie);
    const sheave=lineY(r.x);
    rect(g,r.x-2,sheave-1,5,3,color.ink);
    rect(g,r.x-1,sheave,3,1,color.steel);
    const hy=r.y-6;
    link(g,r.x,sheave+2,r.x,hy,color.ink);
    rect(g,r.x-1,hy,3,2,color.yellow);
    const span=2+2*(1-target.grip);
    link(g,r.x,hy+1,r.x-span,r.y-1,color.steel);
    link(g,r.x+1,hy+1,r.x+span,r.y-1,color.shadow);
    if(clicked<.85) {
      const a=Math.sin(clicked*Math.PI/.85);
      const wx=cx-11, wy=by-22;
      rect(g,wx-2,wy-Math.round(a*2),3,1,color.sun);
      rect(g,cx+4,by-23,3,2,clicked<.23?'#ffe08a':color.ochre);
    }
    stamp(ctx,g,worldX,worldY,cx,by);
    if(target.loaded) {
      // Draw at track scale. The beam stays substantial edge-on and fits the track gauge at release.
      const {x,y,turn}=target,dx=lerp(9,2.5,turn),dy=lerp(0,-8.5,turn);
      const length=Math.hypot(dx,dy);
      for(let i=-1;i<=2;i++){
        const ox=-dy*i/length,oy=dx*i/length;
        link(ctx,x-dx+ox,y-dy+oy,x+dx+ox,y+dy+oy,
          [color.grain,'#bc865c',color.wood,color.darkWood][i+1]);
      }
    }
  }

  function tamper(ctx,s) {
    const g=tamperSprite, x=16,y=22;
    g.clearRect(0,0,g.canvas.width,g.canvas.height);
    const age=s.fx.tamper;
    const working=s.p<1?1-smooth(.977,1,s.p):0;
    const extra=age<.78 ? Math.sin(Math.PI*age/.78) : 0;
    const cycle=tampPhase(s);
    const beat=(.5+.5*Math.cos(cycle*Math.PI*2))*working;
    const manualStroke=extra>0 ? extra*(.5+.5*Math.cos(age*40)) : 0;
    const thrust=Math.max(beat,manualStroke);
    // Twin hydraulic tines close into the ballast underneath the new pair of rails.
    for(const side of [-1,1]) {
      const root=x+side*5,foot=x+side*(5-thrust*2),shoe=y+1+5*thrust;
      link(g,root,y-5,foot,shoe,color.ink);
      link(g,root+1,y-5,foot+1,shoe,color.shine);
      rect(g,foot-1,shoe,3,2,color.shadow);
    }
    const bob=Math.round(thrust*2);
    link(g,x-9,y-9,x-6,y-9,color.ink);
    link(g,x-6,y-9,x-3,y-3,color.steel);
    link(g,x-7,y-9,x-4,y-3,color.ink);
    rect(g,x-5,y-5+bob,12,3,color.ink);rect(g,x-5,y-5+bob,12,1,color.shine);
    rect(g,x-4,y-14+bob,10,9,color.ink);rect(g,x-3,y-13+bob,8,7,color.red);
    rect(g,x-3,y-13+bob,8,2,'#f2aa6e');rect(g,x-3,y-7+bob,8,1,color.rust);
    rect(g,x+2,y-16+bob,3,2,color.ink);
    rect(g,x+1,y-10+bob,3,1,color.ink);rect(g,x+1,y-8+bob,3,1,color.ink);
    rect(g,x-6,y-3,2,2,color.ochre);rect(g,x+5,y-3,2,2,color.ochre);
    if(working>.15 || extra>0) {
      const phase=extra>.05?(age*6)%1:cycle-Math.floor(cycle);
      const amp=Math.max(working,extra);
      for(let i=0;i<4;i++){
        const q=(phase-i*.09)*1.45;
        if(q<=0||q>=1)continue;
        const dir=i%2?1:-1;
        rect(g,x+dir*(4+q*(3+i)),y+4-Math.sin(q*Math.PI)*(2+i)*amp,
          i===1?2:1,1,i%2?color.grain:color.steel);
      }
    }
    const worldX=tampX(s);
    stamp(ctx,g,worldX,trackY(worldX),x,y);
  }

  function draw(ctx,s) {
    crane(ctx,s);
    tamper(ctx,s);
  }
  function hits(s) {
    const cx=craneX(s),by=craneBase(s),tx=tampX(s),tip=jibTip(s,RailWorks.tiePlacement(s));
    const regions=[
      {id:'crane',x:cx-16,y:by-55,w:25,h:33},
      {id:'crane',x:cx-25,y:by-27,w:24,h:17},
      {id:'crane',x:cx-1,y:by-29,w:22,h:19},
      {id:'tamper',x:tx-7,y:trackY(tx)-24,w:19,h:33},
    ];
    // Narrow sections follow the luffing jib and leave the open air underneath interactive.
    for(let i=0;i<8;i++) {
      const u=(i+.5)/8;
      regions.push({id:'crane',x:cx+lerp(tip.x,13,u)*plantScale-6,
        y:by+lerp(tip.y,-38,u)*plantScale-5,w:12,h:10});
    }
    return regions;
  }
  return {draw,hits,dropCount,tampBeat,rackPoint,tamperHandle};
})();
