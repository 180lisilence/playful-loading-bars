// Run with Node.js. Tests use the real animation models and a silent recording sink.
const assert=require('node:assert/strict');
const engine=require('./progress-themes.js');
const {createAudioTracker,syncThemeAudio}=engine;
assert.equal(typeof createAudioTracker,'function','audio tracker export');
assert.equal(typeof syncThemeAudio,'function','audio sync export');

function makeScene(theme){
  const e={theme,story:engine.progressStory(theme),reactions:{},actors:[],drops:[],ripples:[]};
  if(theme==='space')e.spaceCrew=engine.createSpaceCrew();
  if(theme==='forest')e.forestGrove=engine.createForestGrove();
  if(theme==='cats')e.catHouse=engine.createCatHouse();
  return e;
}
function advance(e,dt=1/60,speed=1){
  engine.advanceStory(e.story,dt,speed);
  if(e.spaceCrew)engine.advanceSpaceCrew(e.spaceCrew,e.story,dt,speed);
  if(e.forestGrove)engine.advanceForestGrove(e.forestGrove,e.story,dt,speed);
  if(e.catHouse)engine.advanceCatHouse(e.catHouse,e.story,dt,speed);
}
function movers(e){return e.spaceCrew?e.spaceCrew.couriers:e.catHouse?e.catHouse.couriers:[];}
function walkingActors(e){
  if(e.spaceCrew)return [...e.spaceCrew.couriers,{...e.spaceCrew.engineer,id:'astronaut-engineer'},{...e.spaceCrew.robot,id:'repair-robot'}];
  if(e.forestGrove)return [{...e.forestGrove.gardener,id:'gardener'},...e.forestGrove.residents.filter(b=>!['bird','butterfly'].includes(b.type))];
  if(e.catHouse)return [...e.catHouse.couriers,e.catHouse.assembler,e.catHouse.inspector,e.catHouse.kitten];
  return [];
}
function recorder(){
  const sink={plays:[],loopChanges:[],loops:new Map(),resets:0,paused:false,frame:null,
    play(name,opts={}){this.plays.push({name,opts:{...opts},frame:this.frame});},
    loop(name,on,opts={}){
      const active=Boolean(on);if(this.loops.get(name)!==active)this.loopChanges.push({name,on:active,opts:{...opts},frame:this.frame});
      this.loops.set(name,active);
    },
    reset(){this.resets++;this.loops.clear();},
    setPaused(value){this.paused=Boolean(value);}
  };
  return sink;
}
function sync(tracker,e,sink,options={}){
  sink.frame={phase:e.story.phase,clock:e.story.clock,p:e.story.p,
    walking:new Set(walkingActors(e).filter(w=>w.walking).map(w=>w.id)),
    movers:movers(e).map(w=>({id:w.id,carrying:w.carrying,deliveries:w.deliveries,phase:w.phase}))};
  syncThemeAudio(tracker,e,sink,{time:e.story.clock,progress:e.story.p,phase:e.story.phase,done:e.story.done,...options});
}
const count=(sink,name)=>sink.plays.filter(event=>event.name===name).length;

const CREW_THEMES=['space','forest','cats'];
for(const theme of ['space','forest','cats','ocean','desert']){
  const scene=makeScene(theme),tracker=createAudioTracker(theme),sink=recorder();
  sync(tracker,scene,sink);
  const initial=sink.plays.length;
  for(let i=0;i<180;i++)sync(tracker,scene,sink);
  assert.equal(sink.plays.length,initial,theme+': an unchanged frame cannot replay a sound');

  let completionEdges=0,enteredComplete=false,advancedFrames=0;
  const deliveryEdgeFrames=new Map(),pickupEdgeFrames=new Map();
  for(let i=0;i<100*60;i++){
    advancedFrames++;
    const previousPhase=scene.story.phase;
    const before=movers(scene).map(w=>({id:w.id,carrying:w.carrying,deliveries:w.deliveries}));
    advance(scene);
    const clock=scene.story.clock;
    for(const w of movers(scene)){
      const last=before.find(q=>q.id===w.id);
      if(last&&!last.carrying&&w.carrying)pickupEdgeFrames.set(w.id+':'+clock,true);
      if(last&&w.deliveries>last.deliveries)deliveryEdgeFrames.set(w.id+':'+clock,true);
    }
    if(previousPhase!=='complete'&&scene.story.phase==='complete'){completionEdges++;enteredComplete=true;}
    sync(tracker,scene,sink);
    if(enteredComplete&&scene.story.age>=3)break;
  }
  assert.equal(completionEdges,1);
  assert.equal(count(sink,'complete'),1,theme+': completion plays exactly once per cycle');
  assert.equal(count(sink,'incident'),2,theme+': each story incident plays on entry');
  assert.equal(count(sink,'resolve'),1,theme+': resolving cue plays once');
  assert(sink.plays.length<advancedFrames/3,theme+': sound events are bounded instead of firing every frame');
  if(CREW_THEMES.includes(theme)){
    assert(count(sink,'step')>0,theme+': moving characters have synchronized steps');
    for(const event of sink.plays.filter(event=>event.name==='step')){
      assert(event.frame.walking.size>0,theme+': no footsteps while every character is standing');
      if(event.opts.id)assert(event.frame.walking.has(event.opts.id),theme+': footsteps belong to a currently walking character');
    }
  }else{
    // Ocean/desert drive a single programmatic hero with no carrier crew:
    // no footsteps, cargo pickup or placement cues; only the ambient loop beds in.
    assert.equal(count(sink,'step'),0,theme+': no crew footstep cues');
    assert.equal(count(sink,'pickup'),0,theme+': no cargo pickup cues');
    assert.equal(count(sink,'putdown'),0,theme+': no cargo placement cues');
    assert(sink.loops.get('ambience')===true,theme+': ambient loop starts');
  }
  if(theme==='space'||theme==='cats'){
    assert(count(sink,'pickup')>0,theme+': cargo pickup cue');
    assert(count(sink,'putdown')>0,theme+': cargo placement cue');
    for(const event of sink.plays.filter(event=>event.name==='putdown')){
      const matching=event.opts.id?deliveryEdgeFrames.has(event.opts.id+':'+event.frame.clock):Array.from(deliveryEdgeFrames.keys()).some(key=>key.endsWith(':'+event.frame.clock));
      assert(matching,theme+': placement sound is tied to the box leaving the hand');
    }
    for(const event of sink.plays.filter(event=>event.name==='pickup')){
      const matching=event.opts.id?pickupEdgeFrames.has(event.opts.id+':'+event.frame.clock):Array.from(pickupEdgeFrames.keys()).some(key=>key.endsWith(':'+event.frame.clock));
      assert(matching,theme+': pickup sound is tied to picking up cargo');
    }
  }
  if(theme==='space'){
    assert(count(sink,'charge')>0,'filled fuel cells have charging cues');
    assert.equal(count(sink,'launch'),1,'rocket launch cue fires once');
    assert(sink.loopChanges.some(q=>q.name==='thrust'&&q.on),'rocket flame starts its engine loop');
  }
  if(theme==='forest'){
    assert(sink.loopChanges.some(q=>q.name==='water'&&q.on),'watering starts water sounds');
    assert(sink.loopChanges.some(q=>q.name==='water'&&!q.on),'watering stops water sounds');
    assert(sink.loopChanges.some(q=>q.name==='rain'&&q.on),'rain cue follows the cloud/rain scene');
    assert(sink.loopChanges.some(q=>q.name==='rain'&&!q.on),'rain sound stops at the ending');
    assert(count(sink,'bird')>0,'visible birds produce chirps');
    assert.equal(count(sink,'bloom'),1,'full-forest bloom cue fires once');
  }
  if(theme==='cats'){
    assert(count(sink,'box-open')>=1&&count(sink,'box-open')<=2,'last box has bounded lid-opening cues, not frame-by-frame rustles');
    assert(count(sink,'meow')>0,'the kitten has a matching meow');
    assert(count(sink,'jump')>0,'scripted cat jumps have takeoff sounds');
    assert(count(sink,'land')>0,'scripted cat jumps have landing sounds');
  }

  const standingAt=sink.plays.length;
  for(let i=0;i<180;i++)sync(tracker,scene,sink);
  assert.equal(sink.plays.length,standingAt,theme+': even a frozen walking pose cannot retrigger footfalls');

  // Paused/hidden updates consume their state silently, without a catch-up burst.
  const pausedAt=sink.plays.length;
  for(let i=0;i<60;i++){advance(scene);sync(tracker,scene,sink,{paused:true});}
  assert.equal(sink.plays.length,pausedAt,theme+': pause emits no one-shots');
  assert(Array.from(sink.loops.values()).every(on=>!on),theme+': pause silences every loop');
  sync(tracker,scene,sink,{paused:false});
  assert.equal(sink.plays.length,pausedAt,theme+': resume does not replay accumulated events');

  // A new loop/reset establishes a fresh baseline, then can complete once again.
  const newScene=makeScene(theme),beforeReset=sink.plays.length;
  sync(tracker,newScene,sink);
  assert.equal(sink.plays.length,beforeReset,theme+': resetting does not replay stale actions');
  assert(sink.resets>0,theme+': reset clears the audio channel');
  for(let i=0;i<100*60;i++){
    advance(newScene);sync(tracker,newScene,sink);
    if(newScene.story.phase==='complete')break;
  }
  assert.equal(count(sink,'complete'),2,theme+': next cycle receives one new completion cue');
  console.log(theme+': action edges, thematic loops, once-per-cycle completion, pause/resume and reset passed.');
}
console.log('Audio synchronization tests passed with silent sinks; no browser or sound output required.');
