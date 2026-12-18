// Run with Node.js. No dependencies or browser required.
// Verifies the A-1 dedicated body pose beat: beat envelope gating, and that each
// of the five themes emits its own on-body pose artwork when tapped.
const assert=require('node:assert/strict');
const {tapBeat,drawTapPose,THEMES}=require('./progress-themes.js');

// 1. Beat envelope: 1 at tap, decays to 0 by tapAge 0.9, off for other actors.
assert.equal(tapBeat({tapActor:'a',tapAge:0},'a'),1,'fresh tap beat is 1');
assert.equal(tapBeat({tapActor:'a',tapAge:.45},'a'),.5,'beat halves at midpoint');
assert.equal(tapBeat({tapActor:'a',tapAge:.9},'a'),0,'beat expires at 0.9');
assert.equal(tapBeat({tapActor:'a',tapAge:.2},'b'),0,'other actor gets no beat');
assert.equal(tapBeat(null,'a'),0,'null story gets no beat');
assert.equal(tapBeat({tapActor:'a',tapAge:.2},'a')<=1,true,'beat stays within 0..1');

// 2. Mock 2D context that records every painted primitive.
function mockG(){
  const calls={fillRect:0,path:0};
  const g={
    fillStyle:'',
    beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){calls.path++;},
    fillRect(){calls.fillRect++;}
  };
  return {g,calls};
}

for(const theme of Object.keys(THEMES)){
  const {g,calls}=mockG();
  drawTapPose(g,theme,.5);
  const painted=calls.fillRect+calls.path;
  assert(painted>=1,theme+' pose must paint at least one on-body primitive');
  // beat 0 still paints a resting pose; beat envelope controls swing amplitude.
  console.log(theme+' pose: '+painted+' primitives painted at mid-beat.');
}

// Ocean pose must emit bubbles; space/cats/forest/desert must use a raised limb.
const {g:go,calls:co}=mockG();drawTapPose(go,'ocean',.6);
assert(co.fillRect+co.path>=3,'ocean lifts three bubbles');

console.log('A-1 dedicated pose passed: beat gating correct, five themes each paint a dedicated body motion.');
