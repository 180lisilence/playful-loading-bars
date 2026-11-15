// Run with Node.js. No dependencies or browser required.
const assert=require('node:assert/strict');
const {createCatHouse,advanceCatHouse,catDeliveryX,furnitureRevealRows,layerFurniture,progressStory,advanceStory,nudgeStory}=require('./progress-themes.js');
const allCats=h=>[...h.couriers,h.assembler,h.inspector,h.kitten];
function stepAndCheck(h,s,dt,speed=1){
  const before=allCats(h).map(w=>({x:w.x,y:w.y}));advanceCatHouse(h,s,dt,speed);
  for(const [i,w] of allCats(h).entries()){
    assert(Math.hypot(w.x-before[i].x,w.y-before[i].y)<=100*dt*speed+1e-7,'cat positions stay continuous, including jumps');
  }
}
for(const p of [.25,.5,.8]){
  const house=createCatHouse(),s={p,phase:'work',event:-1,age:0,nudges:0},returned=new Set();let parcels=0;
  for(let i=0;i<80*60;i++){
    const before=house.couriers.map(w=>({phase:w.phase,x:w.x}));stepAndCheck(house,s,1/60);
    for(const [j,w] of house.couriers.entries()){
      if(w.phase==='unload'){
        assert(Math.abs(w.x-catDeliveryX(p))<1e-7,'cargo stops at the current progress');
        if(before[j].phase==='unload')assert.equal(w.x,before[j].x,'cat stands still while putting cargo down');
      }
      if(w.phase==='return'){assert.equal(w.carrying,false);if(w.deliveries>0&&w.x<29.7)returned.add(w.id);}
    }
    parcels=Math.max(parcels,house.parcels.length);
  }
  assert.equal(house.couriers.length,4);assert(parcels>0,'unloaded boxes remain visibly on the floor');
  for(const w of house.couriers){assert(w.deliveries>=2);assert(returned.has(w.id),'each mover returns to pickup');}
}
for(const speed of [1,3.2]){
  const house=createCatHouse(),s=progressStory('cats'),phases=new Set();let reveal=false;
  for(let i=0;i<120*60;i++){
    advanceStory(s,1/60,speed);phases.add(s.phase);if(s.phase==='stuck')nudgeStory(s);
    stepAndCheck(house,s,1/60,speed);
    if(house.kitten.visibility>.8)reveal=true;
    for(const w of house.couriers)if(w.phase==='unload')assert(Math.abs(w.dropX-catDeliveryX(w.dropProgress))<1e-7);
    if(s.phase==='complete'&&s.age>11)break;
  }
  assert(reveal);assert.equal(house.kitten.phase,'perch');assert.equal(house.kitten.x,277);assert.equal(house.kitten.y,39);
  assert(house.couriers.some(w=>w.phase==='sleep'),'movers reach their resting places without teleporting');
  for(const phase of ['work','incident','stuck','resolve','complete'])assert(phases.has(phase));
}
for(const height of [7,12,26,40,46]){
  let last=0;
  for(let i=0;i<=100;i++){
    const rows=furnitureRevealRows(i/100,0,1,height);
    assert(rows>=last&&rows<=height);assert.equal(rows,Math.floor(rows));last=rows;
  }
  assert.equal(last,height);
}
const anchors=[],clips=[];
const ctx={save(){},restore(){},translate(x,y){anchors.push([x,y]);},beginPath(){},rect(x,y,w,h){clips.push([x,y,w,h]);},clip(){},scale(){throw Error('Furniture must never scale');}};
let draws=0;
for(const p of [.25,.5,.75,1])layerFurniture(ctx,p,0,1,213,69,26,()=>draws++);
assert.equal(draws,4);assert(anchors.every(([x,y])=>x===213&&y===69));
assert(clips.every(([x,y,w,h])=>y+h===4),'all reveal layers share one stationary bottom edge');
console.log('Cats passed: 6 permanent cats, 4 movers unload at live progress, visible placed boxes, empty return trips, continuous story/rest/kitten jumps, fixed-size layered furniture.');
