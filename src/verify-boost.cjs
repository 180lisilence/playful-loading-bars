// Run with Node.js. No dependencies or browser required.
// Verifies the playful tap boost: cooldown, per-phase gating, and the stop cap.
const assert=require('node:assert/strict');
const {progressStory,advanceStory,boostStory,BOOST_ACTOR,BOOST_BAR,BOOST_COOLDOWN,COMBO_WINDOW,COMBO_MAX,THEMES,STOPS}=require('./progress-themes.js');

const DT=1/60;
for(const theme of Object.keys(THEMES)){
  // 1. First boost in the work phase raises progress; the next within cooldown is rejected.
  let s=progressStory(theme);
  const p0=s.p;
  assert.equal(boostStory(s,BOOST_ACTOR,0),true,theme+' first boost applies in work phase');
  assert(s.p>p0,theme+' boost raises progress');
  assert.equal(boostStory(s,BOOST_ACTOR,BOOST_COOLDOWN*.5),false,theme+' boost blocked by cooldown');
  const pCool=s.p;
  assert.equal(boostStory(s,BOOST_ACTOR,BOOST_COOLDOWN+0.01),true,theme+' boost applies after cooldown');
  assert(s.p>pCool,theme+' boost resumes after cooldown');

  // Combo: boosts inside the window stack the combo; the bonus is capped, then resets outside the window.
  s=progressStory(theme);
  boostStory(s,BOOST_ACTOR,0);
  assert.equal(s.combo,1,theme+' first tap combo 1');
  boostStory(s,BOOST_ACTOR,BOOST_COOLDOWN+0.01);
  assert.equal(s.combo,2,theme+' second tap within window combo 2');
  for(let i=0;i<6;i++)boostStory(s,BOOST_ACTOR,BOOST_COOLDOWN+0.01+i*0.3);
  assert.equal(s.combo,COMBO_MAX,theme+' combo capped at '+COMBO_MAX);
  boostStory(s,BOOST_ACTOR,s.lastTap+COMBO_WINDOW+0.01);
  assert.equal(s.combo,1,theme+' combo resets after window');

  // 2. Boost never crosses the theme's stop threshold.
  s=progressStory(theme);
  const stop=STOPS[theme];
  for(let i=0;i<200;i++)boostStory(s,BOOST_ACTOR,i*.5);
  assert(s.raw<=stop+1e-9,theme+' boost does not pass the stop');
  assert(s.p<=stop+1e-9,theme+' reported progress does not pass the stop');

  // 3. Outside the work phase a boost does nothing.
  s=progressStory(theme);
  let guard=0;
  while(s.phase==='work'&&guard<2000){advanceStory(s,DT);guard++;}
  assert.equal(s.phase,'incident',theme+' reaches an incident phase');
  assert.equal(boostStory(s,BOOST_ACTOR,5),false,theme+' boost rejected in incident');
  while(s.phase!=='stuck'&&guard<4000){advanceStory(s,DT);guard++;}
  if(s.phase==='stuck')assert.equal(boostStory(s,BOOST_ACTOR,5),false,theme+' boost rejected in stuck');

  // 4. Auto completion still finishes without any boost input.
  s=progressStory(theme);guard=0;
  while(s.phase!=='complete'&&guard<4000){advanceStory(s,DT);guard++;}
  assert.equal(s.phase,'complete',theme+' still auto-completes');
  assert.equal(s.p,1,theme+' completion reaches exactly 100%');
  console.log(theme+' boost: cooldown/stop/phase guards pass, auto-completion intact.');
}
console.log('Playful tap boost passed: boosts are paced, capped, phase-gated, and never block auto-completion.');
