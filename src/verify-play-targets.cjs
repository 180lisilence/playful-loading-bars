// Run with Node.js. No dependencies or browser required.
// Verifies the playful collectible loop: target generation, collection count,
// paced progress boost, celebration trigger, stop cap, and phase gating.
const assert=require('node:assert/strict');
const {progressStory,advanceStory,createPlayTargets,playTargetAt,collectPlayTarget,advancePlayTargets,drawPlayTargets,PLAY_TOTAL,BOOST_COOLDOWN,THEMES,STOPS}=require('./progress-themes.js');

const DT=1/60;
for(const theme of Object.keys(THEMES)){
  // 1. Three targets are generated per theme, uncollected, with unique ids.
  let s=progressStory(theme);
  let targets=createPlayTargets(theme);
  assert.equal(targets.length,PLAY_TOTAL,theme+' generates PLAY_TOTAL targets');
  assert(targets.every(q=>!q.collected),theme+' targets start uncollected');
  const ids=targets.map(q=>q.id);
  assert.equal(new Set(ids).size,ids.length,theme+' target ids are unique');

  // 2. First collection in work phase raises progress and counts; cooldown
  //    blocks the next collection just like the tap boost.
  const raw0=s.raw;
  assert.equal(collectPlayTarget(s,targets[0],0),true,theme+' first collect applies in work phase');
  assert.equal(s.collect,1,theme+' collect counter increments');
  assert(s.raw>raw0,theme+' collect contributes progress');
  assert(s.collectBoost>0,theme+' collect boost is recorded');
  assert.equal(collectPlayTarget(s,targets[1],BOOST_COOLDOWN*.5),false,theme+' collect blocked by cooldown');
  const rawCool=s.raw;
  assert.equal(collectPlayTarget(s,targets[1],BOOST_COOLDOWN+0.01),true,theme+' collect applies after cooldown');
  assert(s.raw>rawCool,theme+' collect resumes after cooldown');

  // 3. Collecting the final target triggers the celebration marker.
  s=progressStory(theme);targets=createPlayTargets(theme);
  for(let i=0;i<PLAY_TOTAL;i++)collectPlayTarget(s,targets[i],i*(BOOST_COOLDOWN+0.01));
  assert.equal(s.collect,PLAY_TOTAL,theme+' collects all targets');
  assert.equal(s.celebrate,1,theme+' celebration triggers when loop completes');

  // 4. Collection never crosses the theme stop threshold.
  s=progressStory(theme);targets=createPlayTargets(theme);
  for(let i=0;i<60;i++)collectPlayTarget(s,targets[i%PLAY_TOTAL],i*.5);
  assert(s.raw<=STOPS[theme]+1e-9,theme+' collect does not pass the stop');
  assert(s.p<=STOPS[theme]+1e-9,theme+' reported progress does not pass the stop');

  // 5. Outside the work phase a collect does nothing.
  s=progressStory(theme);
  let guard=0;
  while(s.phase==='work'&&guard<2000){advanceStory(s,DT);guard++;}
  assert.equal(s.phase,'incident',theme+' reaches an incident phase');
  assert.equal(collectPlayTarget(s,createPlayTargets(theme)[0],5),false,theme+' collect rejected in incident');

  // 6. Hit test: inside the rect returns the target; outside returns null.
  s=progressStory(theme);targets=createPlayTargets(theme);
  const t=targets[0];
  const hit=playTargetAt({x:t.x,y:t.y},targets);
  assert.equal(hit,t,theme+' hit test returns target inside rect');
  assert.equal(playTargetAt({x:0,y:0},targets),null,theme+' hit test misses outside rect');

  // 7. Advance ages collected targets out after the short fly-off animation.
  targets=createPlayTargets(theme);
  collectPlayTarget(progressStory(theme),targets[0],0);
  advancePlayTargets(targets,0.46);
  assert.equal(targets.some(q=>q.collected),false,theme+' collected target flies off and is removed');

  // 8. The draw routine paints the three parcel marks on the scene buffer.
  const painted=[];
  const mg={fillStyle:'',font:'',textBaseline:'',textAlign:'',
    fillRect(x,y,w,h,c){painted.push({x,y,w,h,c});},
    fillText(){},save(){},restore(){},translate(){},scale(){}};
  const me={theme,story:{collect:0,collectTotal:PLAY_TOTAL},targets:createPlayTargets(theme)};
  drawPlayTargets(mg,me,18);
  assert(painted.length>=PLAY_TOTAL*3,theme+' draw routine paints parcel marks for every target');

  console.log(theme+' collectible loop: generation/count/cooldown/stop/celebrate pass.');
}
console.log('Playful collectible loop passed: collects are paced, capped, phase-gated, and trigger celebration on completion.');
