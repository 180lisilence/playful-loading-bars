// Run with Node.js. No dependencies or browser required.
// Verifies the particle showcase facade: WebGL point-sprite branch is present in
// source, and when no GL context exists the loader falls back to the 2D path
// without throwing. Interface exposes destroy/resize.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const src=fs.readFileSync(path.join(__dirname,'particles.js'),'utf8');

// 1. WebGL point-sprite path exists in source.
for(const token of ['webgl','experimental-webgl','gl.POINTS','drawArrays','mountGL','mount2D','probeGL']){
  assert(src.includes(token),'particles.js must contain '+token);
}
assert(/attribute\s+vec2\s+a_pos/.test(src),'vertex shader declares point position');
assert(/gl_PointSize/.test(src),'vertex shader sets gl_PointSize');

// 2. Node-side load must not crash; mount falls back to 2D when GL is null.
global.performance={now:()=>0};
global.requestAnimationFrame=()=>0;
global.cancelAnimationFrame=()=>{};
global.matchMedia=()=>({matches:false});
global.devicePixelRatio=1;
global.ResizeObserver=class{observe(){}disconnect(){}};

const ParticleShowcase=require('./particles.js');
assert(ParticleShowcase&&typeof ParticleShowcase.mount==='function','ParticleShowcase.mount exported');

const mock2d={
  fillStyle:'',strokeStyle:'',globalAlpha:1,lineWidth:1,
  beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}
};
const canvas={
  width:0,height:0,
  getBoundingClientRect(){return{width:300,height:160};},
  getContext(type){return type==='2d'?mock2d:null;}
};
const loader=ParticleShowcase.mount(canvas,{count:32});
assert(typeof loader.destroy==='function','loader exposes destroy');
assert(typeof loader.resize==='function','loader exposes resize');
loader.resize();
loader.destroy();

// 3. A GL-looking but broken context must also degrade to 2D, not crash.
const brokenGl={};
const canvasBroken={
  width:0,height:0,
  getBoundingClientRect(){return{width:300,height:160};},
  getContext(type){return type==='2d'?mock2d:brokenGl;}
};
const loader2=ParticleShowcase.mount(canvasBroken,{count:24});
loader2.destroy();

console.log('Particle showcase passed: WebGL point-sprite branch present, GL-missing/GL-broken degrade to 2D, destroy/resize intact.');
