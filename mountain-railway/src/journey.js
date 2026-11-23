(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const scene=$('.scene'), world=$('.world'), canvas=$('#painting'), g=canvas.getContext('2d',{alpha:false});
  const shell=$('.capsule'), west=$('.west').getContext('2d'), east=$('.east').getContext('2d');
  const vergeWidth=west.canvas.width, visibleHeight=222;
  const percent=$('#percent'), buttons=[...document.querySelectorAll('[data-hit]')], status=$('#arrival');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const crew=['worker','aligner','ballast','sleeper','flagger'];
  const people=[...crew,'postman','child','driver'];
  const machines=['crane','tamper'];
  const ids=['whistle','mail',...people,...machines,'signal','station','track','bird'];
  const workTargets=new Set([...people,...machines]);
  const length=36, {startX,endX}=Rail;
  let s, elapsed, lastTime, paused, press, point, planes, startled, nextCelebrationCue;
  const pendingHops=new Set();
  let worldWidth=800, sceneWidth=800, focused=null, lastPercent=-1;
  let hits=[], hitButtons=new Map();

  function reset() {
    s={t:0,p:0,percent:0,end:0,night:0,engineX:startX,speed:0,pace:1,reduced,manualSignal:null,fx:Object.fromEntries(ids.map(id=>[id,Infinity]))};
    pendingHops.clear();nextCelebrationCue=0;
    elapsed=0; paused=false; press=null; point=null; planes=[]; startled=[]; focused=null;
    lastTime=null; lastPercent=-1; status.textContent='';
  }
  // The integrated speed ramps keep the locomotive's start and braking continuous.
  function distance(u) {
    const a=.085,b=.15,normal=1-(a+b)/2;
    if(u<a)return u*u/(2*a*normal);
    if(u>1-b)return 1-(1-u)*(1-u)/(2*b*normal);
    return (u-a/2)/normal;
  }
  function personPan(id) {
    const b=hitButtons.get(id);
    return b?Rail.clamp((b.x+b.w/2-400)/510,-.75,.75):0;
  }
  function startHop(id,age=0) {
    s.fx[id]=age;
    RailAudio.event('hop',personPan(id));
    if(crew.includes(id)) RailAudio.event(id);
  }
  function advanceReactions(dt) {
    for(const id of ids) {
      const before=s.fx[id], age=before+dt;
      s.fx[id]=age;
      if(!people.includes(id)) continue;
      if(before<RailActors.landingAge && age>=RailActors.landingAge) RailAudio.event('footfall',personPan(id));
      // One buffered jump lets quick taps chain without moving airborne feet back to the ground.
      if(age>=RailActors.hopDuration && pendingHops.delete(id)) startHop(id,age-RailActors.hopDuration);
    }
  }
  function step(dt) {
    const oldX=s.engineX, oldP=s.p, oldEnd=s.end, wasClear=RailWorks.isClear(s);
    const previousTies=RailMachines.dropCount(s), previousStroke=RailMachines.tampBeat(s);
    s.t+=dt;
    advanceReactions(dt);
    const boost=press && performance.now()-press.start>420 ? 2.9 : 1;
    const responding=s.fx.signal<2.5 && RailWorks.beforeSignal(s);
    const clearance=responding?(s.manualSignal?1.22:.28):1;
    s.pace+=(boost*clearance-s.pace)*(1-Math.exp(-dt*4.5));
    elapsed+=dt*s.pace;
    s.p=elapsed>=length ? 1 : Math.max(0,distance(elapsed/length));
    s.percent=s.p===1 ? 100 : Math.floor(s.p*100);
    s.engineX=startX+(endX-startX)*s.p;
    s.speed=dt ? (s.engineX-oldX)/dt : 0;
    s.end=s.p===1?(oldP===1?oldEnd+dt:0):0;
    s.night=RailSky.nightAt(s.p);
    const hammerIndex=x=>Math.floor(((x-startX)*.31 - Math.PI/2)/(2*Math.PI));
    if (s.p<.995 && s.fx.worker>=1.13 && hammerIndex(s.engineX)>hammerIndex(oldX)) RailAudio.event('worker');
    // The shovel throws ballast at phase .37 of its 28-pixel stride (starting at .18).
    const shovelThrow=x=>Math.floor((x-startX)/28+.18-.37);
    if (s.p<.945 && s.fx.ballast>=.95 && shovelThrow(s.engineX)>shovelThrow(oldX)) RailAudio.event('ballast');
    if (RailMachines.dropCount(s)>previousTies) RailAudio.event('tieDown');
    if (RailMachines.tampBeat(s)>previousStroke) RailAudio.event('tampStroke');
    if (RailWorks.isClear(s)!==wasClear) RailAudio.event('signal');
    if (oldP<.12 && s.p>=.12) RailAudio.event('bird');
    if (oldP<.545 && s.p>=.545) RailAudio.event('mail');
    if (oldP<1 && s.p===1) {
      RailAudio.event('arrive'); s.fx.station=0;
      status.textContent='列车抵达云顶邮局。';
    }
    if (oldEnd<5.5 && s.end>=5.5) RailAudio.event('mail');
    if (oldEnd<6.6 && s.end>=6.6) {
      s.childAgeAtRelease=s.fx.child-(s.end-6.6);
      RailAudio.event('star'); status.textContent='小邮差把信交给孩子，星灯升上了夜空。';
    }
    while(s.p===1 && nextCelebrationCue<RailCelebration.cues.length && RailCelebration.cues[nextCelebrationCue].time<=s.end) {
      const cue=RailCelebration.cues[nextCelebrationCue++];
      if(!s.reduced) RailAudio.event(cue.id,cue.pan);
    }
    RailAudio.step(s);
  }
  function launchPlane() {
    planes.push({...RailActors.trainPoint(s,-54,-17),t:s.t});
    if (planes.length>6) planes.shift();
  }
  function action(id, xy) {
    if (id==='replay') {replayTrip(); return;}
    if (id==='mail' && s.end>=6.6) {
      const coach=hitButtons.get('mail');
      if (!xy || (xy.x>=coach.x && xy.x<=coach.x+coach.w && xy.y>=coach.y && xy.y<=coach.y+coach.h)) {
        replayTrip(); return;
      }
    }
    if(paused){paused=false;lastTime=null;}
    if(people.includes(id)) {
      if(s.fx[id]<RailActors.hopDuration) pendingHops.add(id);
      else startHop(id);
      return;
    }
    if(id==='signal')s.manualSignal=!RailWorks.isClear(s);
    s.fx[id]=0; RailAudio.event(id);
    if(id==='mail') launchPlane();
    if(id==='whistle'){
      startled.push({...RailActors.trainPoint(s,16,-33),t:s.t});
      if(startled.length>3) startled.shift();
    }
    if(id==='track') point=xy || {x:s.engineX,y:Rail.trackY(s.engineX)-14};
    if(!reduced && (id==='track'||id==='signal')) {
      shell.animate([{transform:'translateY(0)'},{transform:'translateY(2px)'},{transform:'translateY(-1px)'},{transform:'translateY(0)'}],{duration:210});
    }
  }
  function paperFlight() {
    planes=planes.filter(v=>s.t-v.t<4);
    for (const plane of planes) {
      const u=(s.t-plane.t)/4;
      const path=a=>({
        x:Math.round(plane.x+132*a+14*Math.sin(a*2*Math.PI)),
        y:Math.round(plane.y-54*Math.sin(a*Math.PI*.88)-a*18+7*Math.sin(a*3*Math.PI))
      });
      const pos=path(u);
      g.save();g.globalAlpha=1-Rail.smooth(.80,1,u);
      for(let i=1;i<=8;i++) {
        if(u<i*.013) break;
        const a=path(u-i*.013);
        if(i%2){g.fillStyle='#f7e7bd';g.fillRect(a.x,a.y,2,1);}
      }
      Rail.pixelLine(g,pos.x-5,pos.y-1,pos.x+4,pos.y-3,'#4c6261');
      Rail.pixelLine(g,pos.x-5,pos.y,pos.x+4,pos.y-2,'#fff2c8');
      Rail.pixelLine(g,pos.x-2,pos.y+2,pos.x+3,pos.y-1,'#e1ba87');
      g.fillStyle='#b25541';g.fillRect(pos.x-3,pos.y+1,2,1);g.restore();
    }
    startled=startled.filter(v=>s.t-v.t<3.2);
    for (const flock of startled) {
      for(let i=0;i<4;i++){
        const t=s.t-flock.t-i*.095;
        if(t<0) continue;
        const x=flock.x+10*i+25*t+i*t*2,y=flock.y-15-14*t+i*2-Math.sin(t*1.7)*9;
        const wing=Math.sin(t*10+i)>.05?1:-2;
        g.save();g.globalAlpha=Math.max(0,1-Rail.smooth(2.15,2.9,t));
        Rail.pixelLine(g,x-3,y+wing,x,y,'#425653');
        Rail.pixelLine(g,x+1,y,x+3,y+wing,'#425653');g.restore();
      }
    }
  }
  function finalStars() {
    if(s.end<6.6) return;
    const pts=[[701,54],[685,45],[673,49],[663,39],[649,45],[633,34],[620,42]];
    for(let i=0;i<pts.length;i++){
      const age=s.end-6.9-i*.25;
      if(age<=0) continue;
      const [x,y]=pts[i],q=Rail.smooth(0,.7,age);
      g.save();g.globalAlpha=q*(.65+.22*Math.sin(s.t*1.8+i));
      g.fillStyle='#fff0bc';g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3);
      if(i>0 && age<2.6){
        g.globalAlpha=.23*q*(1-Rail.smooth(.8,2.6,age));
        Rail.pixelLine(g,x,y,...pts[i-1],'#fff3bb');
      }
      g.restore();
    }
  }
  function updateLayout() {
    const box=scene.getBoundingClientRect();
    sceneWidth=box.width;
    // On small phones, trade a strip of foreground below the bridge for a closer view
    // of the tools. The top edge stays fixed so the sun and fireworks remain in view.
    const framedHeight=198+(visibleHeight-198)*Rail.smooth(370,590,sceneWidth);
    const scale=Math.max(box.height/framedHeight,sceneWidth/(canvas.width+2*vergeWidth));
    worldWidth=canvas.width*scale;
    world.style.width=worldWidth+'px';
    world.style.height=canvas.height*scale+'px';
  }
  function position() {
    const margin=vergeWidth*worldWidth/canvas.width;
    const excess=Math.max(0,worldWidth+2*margin-sceneWidth);
    const follow=Rail.smooth(.06,.965,s.p);
    let target=excess*follow;
    if(focused){
      const box=hitButtons.get(focused);
      if(box) target=Rail.clamp(margin+(box.x+box.w/2)*worldWidth/800-sceneWidth/2,0,excess);
    }
    world.style.transform='translateX('+(margin-target).toFixed(2)+'px)';
  }
  // The rounded ends reveal a little extra hillside beyond the route. Sample only the
  // landscape pass, before any rolling stock, station or people are painted.
  function drawVerges() {
    const sample=22;
    for(const ctx of [west,east]) {
      ctx.setTransform(-1,0,0,1,vergeWidth,0);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(canvas,ctx===west?0:canvas.width-sample,0,sample,visibleHeight,0,0,vergeWidth,visibleHeight);
    }
  }
  function hitAt(x,y,pointerType) {
    const contains=box=>x>=box.x && x<=box.x+box.w && y>=box.y && y<=box.y+box.h;
    const covered=hits.filter(contains);
    for(const id of ['replay','bird']) if(covered.some(box=>box.id===id)) return id;
    // When two moving targets meet on the platform, pick the one nearest the tap.
    // This also lets a tap on the machine cab land independently of the crew beside it.
    let nearestBody, best=Infinity;
    for(const box of covered) {
      if(!workTargets.has(box.id))continue;
      const dx=x-box.x-box.w/2, dy=(y-box.y-box.h/2)*.75;
      const d=dx*dx+dy*dy;
      if(d<best){nearestBody=box.id;best=d;}
    }
    if(nearestBody)return nearestBody;
    const direct=['mail','whistle','signal','station'].find(id=>covered.some(box=>box.id===id)) || 'track';
    // A quick second tap can land where the person's feet were, even while the sprite is in the air.
    const airborne=people.filter(id=>s.fx[id]<RailActors.landingAge);
    if(airborne.length) {
      const resting={...s.fx};
      for(const id of airborne) resting[id]=Infinity;
      const ground=RailActors.hits({...s,fx:resting}).find(box=>airborne.includes(box.id) && contains(box));
      if(ground) return ground.id;
    }
    if(direct!=='track' || pointerType!=='touch') return direct;
    let nearest=direct, radius=5*800/worldWidth;
    for(const box of hits) {
      if(!workTargets.has(box.id)) continue;
      const dx=Math.max(box.x-x,0,x-box.x-box.w), dy=Math.max(box.y-y,0,y-box.y-box.h);
      const distance=Math.hypot(dx,dy);
      if(distance<radius) {nearest=box.id;radius=distance;}
    }
    return nearest;
  }
  function coords(clientX,clientY) {
    const box=world.getBoundingClientRect();
    return {x:(clientX-box.left)*800/box.width,y:(clientY-box.top)*254/box.height};
  }
  function setHotspots() {
    hits=[...RailActors.hits(s),...RailMachines.hits(s),RailWorks.hit()];
    if(s.end>=6.6) hits.push({id:'replay',...RailActors.bubbleHit(s)});
    hitButtons=new Map();
    for(const box of hits){
      const old=hitButtons.get(box.id);
      if(!old || old.w<box.w)hitButtons.set(box.id,box);
    }
    for(const button of buttons) {
      const b=hitButtons.get(button.dataset.hit);
      if(!b) {
        if(!button.hidden) button.hidden=true;
        continue;
      }
      if(button.hidden) button.hidden=false;
      button.style.left=b.x/8+'%';button.style.top=b.y/2.54+'%';
      button.style.width=b.w/8+'%';button.style.height=b.h/2.54+'%';
    }
  }
  function updateProgress() {
    if(s.percent===lastPercent) return;
    lastPercent=s.percent;
    percent.textContent=s.percent+'%';
    canvas.setAttribute('aria-valuenow',String(s.percent));
  }
  function unlock() {RailAudio.unlock();}
  function toggleSound() {
    if (!RailAudio.unlocked && !RailAudio.muted) unlock();
    else RailAudio.toggle();
  }
  function replayTrip() {unlock(); reset(); RailAudio.event('restart'); render();}
  function render() {
    g.imageSmoothingEnabled=false;
    s.balloonScale=Rail.clamp(.8*canvas.width/worldWidth,1,1.65);
    RailScenery.draw(g,s);RailCelebration.sky(g,s);finalStars();
    Rail.inDaylight(g,s,RailWorks.railbed);drawVerges();RailWorks.signal(g,s);
    RailCelebration.ground(g,s);RailActors.draw(g,s);
    paperFlight();RailWorks.feedback(g,s,point);RailScenery.front(g,s);
    setHotspots();position();updateProgress();
  }
  function frame(now) {
    if(!document.hidden && !paused) {
      const dt=lastTime==null?0:Math.min(.10,Math.max(0,(now-lastTime)/1000));
      step(dt);render();
    }
    lastTime=now;requestAnimationFrame(frame);
  }
  scene.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    const xy=coords(e.clientX,e.clientY);
    focused=null;unlock();
    press={id:e.pointerId,start:performance.now(),x:e.clientX,y:e.clientY,action:hitAt(xy.x,xy.y,e.pointerType),xy};
    scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointerup',e=>{
    if(!press || press.id!==e.pointerId)return;
    const old=press;press=null;
    if (performance.now()-old.start<420 && Math.hypot(e.clientX-old.x,e.clientY-old.y)<14) action(old.action,old.xy);
    if (scene.hasPointerCapture(e.pointerId)) scene.releasePointerCapture(e.pointerId);
  });
  const cancel=()=>{press=null;};
  scene.addEventListener('pointercancel',cancel);scene.addEventListener('lostpointercapture',cancel);
  for(const b of buttons) {
    b.addEventListener('focus',()=>{if (b.matches(':focus-visible')){focused=b.dataset.hit;position();}});
    b.addEventListener('blur',()=>{focused=null;});
    b.addEventListener('click',e=>{if(e.detail===0){unlock();action(b.dataset.hit);}});
  }
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    if(e.code==='Space' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();paused=!paused;lastTime=null;press=null;}
    if(e.code==='KeyM')toggleSound();
    if(e.code==='KeyR')replayTrip();
  });
  document.addEventListener('visibilitychange',()=>{lastTime=null;press=null;});
  window.addEventListener('blur',cancel);
  const observer=new ResizeObserver(()=>{updateLayout();render();});
  reset();updateLayout();render();observer.observe(scene);requestAnimationFrame(frame);
})();
