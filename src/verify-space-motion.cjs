// Run with Node.js. No dependencies or browser required.
const assert=require('node:assert/strict');
const {createSpaceCrew,advanceSpaceCrew,spaceDeliveryX,progressStory,advanceStory,nudgeStory}=require('./progress-themes.js');

function crewActors(crew){return [...crew.couriers,crew.engineer,crew.robot];}
function stepAndCheck(crew,story,dt,speed=1){
  const previous=crewActors(crew).map(w=>({x:w.x,y:w.y}));
  advanceSpaceCrew(crew,story,dt,speed);
  for(const [i,w] of crewActors(crew).entries()){
    const moved=Math.hypot(w.x-previous[i].x,w.y-previous[i].y);
    assert(moved<=31*dt*speed+1e-7,'scene transition must not teleport any crew member');
  }
}

// Deliver to the live front, stand still while unloading, return empty and repeat.
for(const p of [.25,.5,.8]){
  const crew=createSpaceCrew(),story={p,phase:'work',event:-1,nudges:0};
  const returned=new Set();
  for(let i=0;i<70*60;i++){
    const before=crew.couriers.map(w=>({phase:w.phase,x:w.x}));
    stepAndCheck(crew,story,1/60);
    for(const [j,w] of crew.couriers.entries()){
      if(w.phase==='unload'){
        assert(Math.abs(w.x-spaceDeliveryX(p))<1e-7,'cargo must stop at current progress, not at the end');
        if(before[j].phase==='unload')assert.equal(w.x,before[j].x,'stand still to unload');
      }
      if(w.phase==='return'){
        assert.equal(w.carrying,false,'return trip must be empty-handed');
        if(w.deliveries>0&&w.x<=29.5)returned.add(w.id);
      }
    }
  }
  assert.equal(crew.couriers.length,4);
  for(const w of crew.couriers){assert(w.deliveries>=2,'all four haulers must complete multiple deliveries');assert(returned.has(w.id),'each hauler must walk back to pickup');}
}

// Exercise both incidents, repair nudges and completion at normal/accelerated speed.
for(const speed of [1,3.2]){
  const crew=createSpaceCrew(),story=progressStory('space'),phases=new Set();
  for(let i=0;i<100*60;i++){
    advanceStory(story,1/60,speed);phases.add(story.phase);
    if(story.phase==='stuck')nudgeStory(story);
    stepAndCheck(crew,story,1/60,speed);
    for(const w of crew.couriers){
      if(w.phase==='unload')assert(Math.abs(w.dropX-spaceDeliveryX(w.dropProgress))<1e-7);
    }
    if(story.phase==='complete'&&story.age>7)break;
  }
  for(const p of ['work','incident','stuck','resolve','complete'])assert(phases.has(p),'exercise '+p);
}
console.log('Space motion passed: 4 haulers, live-front unloading, empty returns, repeat trips, continuous scene transitions, normal and accelerated speed.');
