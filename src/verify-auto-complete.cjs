// Run with Node.js. No dependencies or browser required.
const assert=require('node:assert/strict');
const {progressStory,advanceStory,nudgeStory,THEMES}=require('./progress-themes.js');

const DT=1/60;
function run(theme,speed=1,taps=[]){
  const s=progressStory(theme);
  let elapsed=0,stalledAt=null,stallProgress=null,resumedAt=null,completedAt=null,tap=0;
  const limit=THEMES[theme].duration/speed+20;
  for(let i=0;i<Math.ceil(limit/DT);i++){
    if(stalledAt!==null&&tap<taps.length&&elapsed-stalledAt>=taps[tap]){
      assert.equal(nudgeStory(s),true,'scheduled tap must reach the final hold');tap++;
    }
    advanceStory(s,DT,speed);elapsed+=DT;
    if(stalledAt===null&&s.phase==='stuck'){
      stalledAt=elapsed;stallProgress=s.p;
    }
    if(stalledAt!==null&&resumedAt===null&&s.p>stallProgress+1e-7)resumedAt=elapsed;
    if(s.phase==='complete'){
      assert.equal(s.p,1,'completed percentage must be exactly 100%');
      completedAt=elapsed;break;
    }
  }
  assert.notEqual(stalledAt,null,theme+' reaches its final hold');
  assert.notEqual(resumedAt,null,theme+' automatically resumes progress');
  assert.notEqual(completedAt,null,theme+' reaches 100% without requiring input');
  assert.equal(tap,taps.length,'all scheduled taps were exercised');
  return {hold:resumedAt-stalledAt,finish:completedAt-stalledAt};
}

for(const theme of Object.keys(THEMES)){
  for(const speed of [1,3.2]){
    const untouched=run(theme,speed);
    assert(untouched.hold>=2.4&&untouched.hold<=2.65,theme+' holds for about 2.5 seconds');
    assert(untouched.finish<=5,theme+' finishes soon after the short hold');

    // A partial interaction must not restart the automatic waiting deadline.
    for(const taps of [[.6],[.6,2.1]]){
      const partial=run(theme,speed,taps);
      assert(partial.hold<=untouched.hold+DT*2,'one or two clicks must not extend the hold');
      assert(partial.finish<=untouched.finish+DT*2,'clicks must not delay automatic completion');
    }

    const early=run(theme,speed,[.4,.8,1.2]);
    assert(early.hold<1.4,'three voluntary taps can still advance the ending early');
    assert(early.finish<untouched.finish,'voluntary taps can speed up the ending');
    console.log(theme+' '+speed+'x: unattended hold '+untouched.hold.toFixed(2)+'s, completion '+untouched.finish.toFixed(2)+'s after hold starts.');
  }
}
console.log('Automatic completion passed: every theme reaches 100% after a short hold; partial taps never delay it.');
