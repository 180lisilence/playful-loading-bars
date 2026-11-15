// Run with Node.js. No dependencies or browser required.
const assert=require('node:assert/strict');
const {createForestGrove,advanceForestGrove,forestFrontX,forestGrowth,FOREST_TREES,progressStory,advanceStory,nudgeStory}=require('./progress-themes.js');

function inhabitants(g){return [g.gardener,...g.residents];}
function stepAndCheck(g,s,dt,speed=1){
  const previous=inhabitants(g).map(b=>({x:b.x,y:b.y,bob:b.bob||0}));
  advanceForestGrove(g,s,dt,speed);
  for(const [i,b] of inhabitants(g).entries()){
    const distance=Math.hypot(b.x-previous[i].x,b.y-previous[i].y);
    assert(distance<=32*dt*speed+1e-7,'elf/animal must keep continuous position through scene changes');
    assert(Math.abs((b.bob||0)-previous[i].bob)<=2.5,'rabbit bob stays within a small hop');
  }
  assert(Math.abs(g.waterX-(g.gardener.x+22))<1e-7,'water must land at the spout ahead of the elf');
  assert(Math.abs(g.waterX-g.front)<1e-7,'water must meet the growing forest front');
}

assert.equal(FOREST_TREES.length,48,'three layers of trees');
assert.equal(createForestGrove().residents.length,12,'seven animals/birds and five butterflies');
let previousCount=0;
for(const p of [.25,.5,.8,1]){
  const g=createForestGrove(),s={p,phase:'work',event:-1,nudges:0};
  for(let i=0;i<24*60;i++)stepAndCheck(g,s,1/60);
  assert(Math.abs(g.front-forestFrontX(p))<.01,'water settles at the selected progress');
  const count=FOREST_TREES.filter(q=>forestGrowth(g.front,q.x)>.8).length;
  assert(count>previousCount,'loaded forest becomes denser over a greater area');previousCount=count;
  if(p===.5)assert(count>=20,'halfway scene already feels like a forest');
  if(p===1)assert(g.residents.every(b=>b.visibility>.99),'all wildlife visible in completed forest');
}

for(const speed of [1,3.2]){
  const g=createForestGrove(),s=progressStory('forest'),phases=new Set();
  for(let i=0;i<100*60;i++){
    advanceStory(s,1/60,speed);phases.add(s.phase);
    if(s.phase==='stuck')nudgeStory(s);
    stepAndCheck(g,s,1/60,speed);
    assert(Math.abs(g.front-forestFrontX(s.p))<5,'water follows moving progress without falling far behind');
    if(s.phase==='complete'&&s.age>7)break;
  }
  for(const phase of ['work','incident','stuck','resolve','complete'])assert(phases.has(phase),'exercise '+phase);
}
console.log('Forest passed: 48 trees, 12 residents, water at live front, continuous movement across incidents/rain/ending, normal and accelerated speed.');
