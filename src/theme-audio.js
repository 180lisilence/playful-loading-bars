/* Theme-matched procedural sound. Lazy Web Audio, no files or network requests. */
(function(root){
  'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const bus={context:null,master:null,compressor:null,active:null,muted:false,hidden:false,unlocked:false,unlocking:null,
    channels:new Set(),noise:{},sequence:0,listening:false,closeTimer:0};
  const now=()=>bus.context?bus.context.currentTime:0;
  function safe(action){try{return action();}catch(_){return null;}}
  function disconnect(node){if(node&&node.disconnect)safe(()=>node.disconnect());}
  function ramp(param,value,time=.025){if(!param)return;const t=now();safe(()=>{param.cancelScheduledValues(t);param.setValueAtTime(param.value,t);param.setTargetAtTime(value,t,Math.max(.003,time));});}
  function enabled(ch){return !!(bus.context&&bus.active===ch&&!ch.dead&&!ch.paused&&!bus.muted&&!bus.hidden);}
  function running(){return bus.context&&bus.context.state==='running';}
  function masterLevel(){if(bus.master)ramp(bus.master.gain,bus.muted||bus.hidden?0:.32,.025);}
  function cancelVoice(ch,voice,immediate=false){
    if(voice.cleaned)return;
    if(immediate){voice.cleanup();return;}
    ch.voices.delete(voice);
    const t=now();ramp(voice.gain.gain,.00001,.008);
    for(const source of voice.sources)safe(()=>source.stop(t+.035));
    clearTimeout(voice.timer);voice.timer=setTimeout(voice.cleanup,80);
  }
  function stopVoices(ch){for(const v of [...ch.voices])cancelVoice(ch,v);}
  function stopLoop(ch,name){
    const loop=ch.loops.get(name);if(!loop)return;ch.loops.delete(name);
    ramp(loop.output.gain,.00001,.025);const t=now();
    for(const s of loop.sources)safe(()=>s.stop(t+.07));
    loop.timer=setTimeout(()=>{for(const n of loop.nodes)disconnect(n);},120);
  }
  function quiet(ch){stopVoices(ch);for(const name of [...ch.loops.keys()])stopLoop(ch,name);if(ch.output)ramp(ch.output.gain,0,.012);}
  function refresh(){
    masterLevel();
    for(const ch of bus.channels){
      if(ch.output)ramp(ch.output.gain,enabled(ch)?1:0,.015);
      if(enabled(ch)&&running())reconcile(ch);
    }
  }
  function setMuted(value){
    const next=!!value;if(next===bus.muted)return;bus.muted=next;
    if(next)for(const ch of bus.channels)quiet(ch);
    refresh();
  }
  function installListeners(){
    if(bus.listening||!root.document||!root.document.addEventListener)return;
    bus.listening=true;bus.hidden=!!root.document.hidden;
    root.document.addEventListener('keydown',event=>{
      const target=event.target,tag=target&&target.tagName;
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||target&&target.isContentEditable)return;
      if(event.code==='KeyM'||String(event.key).toLowerCase()==='m'){event.preventDefault();setMuted(!bus.muted);}
    });
    root.document.addEventListener('visibilitychange',()=>{
      bus.hidden=!!root.document.hidden;
      if(bus.hidden)for(const ch of bus.channels)quiet(ch);
      refresh();
    });
  }
  function ensureContext(ch){
    if(bus.context&&bus.context.state!=='closed')return bus.context;
    const factory=ch.factory||(()=>{const AC=root.AudioContext||root.webkitAudioContext;return AC?new AC():null;});
    const context=safe(factory);if(!context)return null;
    bus.context=context;bus.noise={};bus.unlocked=context.state==='running';
    bus.master=context.createGain();bus.master.gain.value=bus.muted||bus.hidden?0:.32;
    bus.compressor=context.createDynamicsCompressor();
    bus.compressor.threshold.value=-20;bus.compressor.knee.value=15;bus.compressor.ratio.value=3;
    bus.compressor.attack.value=.003;bus.compressor.release.value=.13;
    bus.master.connect(bus.compressor);bus.compressor.connect(context.destination);
    if(context.addEventListener)context.addEventListener('statechange',()=>{
      if(context!==bus.context)return;
      if(context.state!=='running')for(const item of bus.channels)quiet(item);
      else{bus.unlocked=true;refresh();}
    });
    return context;
  }
  function ensureOutput(ch){
    if(!bus.context)return null;
    if(ch.context!==bus.context){disconnect(ch.output);ch.context=bus.context;ch.output=bus.context.createGain();ch.output.gain.value=enabled(ch)?1:0;ch.output.connect(bus.master);}
    return ch.output;
  }
  function noiseBuffer(kind='white'){
    if(bus.noise[kind])return bus.noise[kind];
    const context=bus.context,length=Math.max(1,Math.floor(context.sampleRate*2));
    const buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);let brown=0;
    for(let i=0;i<length;i++){const n=Math.random()*2-1;brown=(brown+n*.025)/1.018;data[i]=kind==='brown'?brown*3:n*.7;}
    // Crossfade the seam for quiet loop beds.
    const fade=Math.min(Math.floor(context.sampleRate*.04),length/4|0);
    for(let i=0;i<fade;i++){const u=i/fade;data[i]=data[i]*u+data[length-fade+i]*(1-u);}
    bus.noise[kind]=buffer;return buffer;
  }
  function makeVoice(ch,duration,delay,amplitude,pan){
    if(ch.voices.size>=28)cancelVoice(ch,ch.voices.values().next().value,true);
    const context=bus.context,gain=context.createGain(),nodes=[gain],sources=[];
    const t=context.currentTime+Math.max(0,delay||0),d=Math.max(.018,duration||.1),amp=Math.max(.00001,amplitude);
    gain.gain.setValueAtTime(.00001,t);gain.gain.exponentialRampToValueAtTime(amp,t+Math.min(.014,d*.18));
    gain.gain.exponentialRampToValueAtTime(.00001,t+d);
    const panner=context.createStereoPanner?safe(()=>context.createStereoPanner()):null;
    if(panner){panner.pan.setValueAtTime(clamp(Number(pan)||0,-1,1)*.7,t);gain.connect(panner);panner.connect(ensureOutput(ch));nodes.push(panner);}
    else gain.connect(ensureOutput(ch));
    const voice={gain,nodes,sources,timer:0,cleaned:false,cleanup:null};
    voice.cleanup=()=>{if(voice.cleaned)return;voice.cleaned=true;clearTimeout(voice.timer);ch.voices.delete(voice);for(const s of sources){s.onended=null;safe(()=>s.stop());}for(const n of nodes)disconnect(n);};
    ch.voices.add(voice);voice.timer=setTimeout(voice.cleanup,(Math.max(0,delay||0)+d+.12)*1000);
    return {context,t,d,voice,gain};
  }
  function tone(ch,freq,duration,amp,type='sine',delay=0,to=null,pan=0,filter=null){
    const v=makeVoice(ch,duration,delay,amp,pan),osc=v.context.createOscillator();
    osc.type=type;osc.frequency.setValueAtTime(Math.max(20,freq),v.t);
    if(to)osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),v.t+v.d);
    v.voice.nodes.push(osc);v.voice.sources.push(osc);
    if(filter){const f=v.context.createBiquadFilter();f.type=filter.type||'lowpass';f.frequency.setValueAtTime(filter.freq,v.t);if(filter.to)f.frequency.exponentialRampToValueAtTime(filter.to,v.t+v.d);f.Q.value=filter.q||.7;osc.connect(f);f.connect(v.gain);v.voice.nodes.push(f);}
    else osc.connect(v.gain);
    osc.onended=v.voice.cleanup;osc.start(v.t);osc.stop(v.t+v.d+.025);
  }
  function noise(ch,duration,freq,amp,type='lowpass',delay=0,pan=0,kind='white',q=.7){
    const v=makeVoice(ch,duration,delay,amp,pan),src=v.context.createBufferSource(),f=v.context.createBiquadFilter();
    src.buffer=noiseBuffer(kind);f.type=type;f.frequency.setValueAtTime(freq,v.t);f.Q.value=q;
    src.connect(f);f.connect(v.gain);v.voice.nodes.push(src,f);v.voice.sources.push(src);
    src.onended=v.voice.cleanup;src.start(v.t,Math.random()*.8);src.stop(v.t+v.d+.025);
  }
  function meow(ch,level,pan,pitch=1){
    tone(ch,530*pitch,.36,.075*level,'triangle',0,750*pitch,pan,{type:'bandpass',freq:1050,to:1650,q:2.8});
    tone(ch,750*pitch,.29,.065*level,'triangle',.14,390*pitch,pan,{type:'bandpass',freq:1600,to:780,q:3.2});
    tone(ch,265*pitch,.4,.022*level,'sine',.025,200*pitch,pan);
  }
  function recipe(ch,name,options){
    const theme=ch.theme,l=clamp(options.level===undefined?1:Number(options.level)||0,0,1.5),pan=options.pan||0;
    const variant=Number(options.variant)||0,pitch=1+clamp(variant,-2,2)*.035;
    const T=(f,d,a,type='sine',delay=0,to=null)=>tone(ch,f*pitch,d,a*l,type,delay,to?to*pitch:null,pan);
    const N=(d,f,a,type='lowpass',delay=0,kind='white',q=.7)=>noise(ch,d,f,a*l,type,delay,pan,kind,q);
    if(name==='step'){
      if(theme==='space'){N(.035,1100,.10,'bandpass');T(125,.055,.045,'triangle',0,90);T(1400,.024,.015,'sine');}
      else if(theme==='forest'){N(.065,1150,.095,'bandpass',0,'brown');N(.027,3100,.035,'highpass');}
      else{N(.035,650,.085,'lowpass',0,'brown');T(115,.038,.018,'sine',0,85);}return;
    }
    if(name==='jump'){
      if(theme==='space'){T(370,.16,.075,'triangle',0,960);N(.08,2200,.026,'bandpass');}
      else if(theme==='forest'){T(500,.15,.065,'sine',0,1080);T(1000,.12,.018,'sine',.02,1600);}
      else if(theme==='ocean'){T(430,.15,.07,'triangle',0,860);N(.07,1900,.03,'bandpass');}
      else if(theme==='desert'){T(380,.15,.065,'triangle',0,720);N(.05,600,.04,'lowpass',0,'brown');}
      else{T(360,.12,.065,'triangle',0,780);N(.035,650,.04,'lowpass',0,'brown');}return;
    }
    if(name==='land'){
      N(theme==='forest'?.075:.055,theme==='space'?1150:700,theme==='space'?.12:.085,'lowpass',0,'brown');
      T(theme==='space'?110:90,.08,.045,'sine',0,55);return;
    }
    if(name==='pickup'){
      if(theme==='space'){T(720,.06,.045,'triangle',0,980);N(.04,1750,.035,'bandpass');}
      else if(theme==='forest'){N(.06,1500,.045,'bandpass');T(700,.075,.026,'sine',0,950);}
      else{N(.1,1150,.08,'bandpass');T(190,.045,.023,'triangle',0,150);}return;
    }
    if(name==='putdown'){
      if(theme==='space'){N(.075,1800,.12,'bandpass');T(210,.12,.075,'triangle',0,130);T(1180,.065,.027,'sine');}
      else if(theme==='forest'){N(.09,1000,.085,'lowpass',0,'brown');T(480,.1,.03,'sine',0,320);}
      else{N(.13,1250,.12,'bandpass');T(145,.085,.05,'sine',0,90);N(.045,2200,.035,'highpass',.045);}return;
    }
    if(name==='click'){
      T(theme==='space'?170:theme==='forest'?270:theme==='ocean'?200:theme==='desert'?220:210,.08,.08,theme==='space'?'triangle':'sine',0,95);
      N(.045,theme==='space'?1100:700,.065,'lowpass',0,'brown');return;
    }
    if(name==='release'){T(theme==='space'?160:theme==='ocean'?190:theme==='desert'?200:210,.095,.04,'sine',0,theme==='space'?300:theme==='ocean'?330:350);return;}
    if(name==='charge'){T(760+variant*34,.11,.055,'sine',0,1110+variant*35);T(1540+variant*40,.085,.013,'sine',.025);return;}
    if(name==='meteor'){N(.27,3300,.045,'bandpass');T(1640,.25,.022,'sine',0,680);return;}
    if(name==='bird'){
      T(1850,.085,.042,'sine',0,2790);T(2600,.075,.035,'sine',.105,1960);if(variant%2)T(2250,.085,.025,'sine',.2,3050);return;
    }
    if(name==='meow'){meow(ch,l,pan,pitch);return;}
    if(name==='box-open'){
      N(.12,1550,.10,'bandpass');N(.075,2350,.06,'bandpass',.06);N(.11,950,.065,'bandpass',.12);T(400,.12,.025,'triangle',.08,660);return;
    }
    if(name==='assemble'){N(.038,1250,.075,'bandpass');T(310,.065,.04,'triangle',0,200);return;}
    if(name==='incident'){
      if(theme==='space'){T(760,.13,.04,'triangle',0,490);N(.14,2200,.055,'bandpass',.06);}
      else if(theme==='forest'){N(.28,1050,.065,'bandpass',0,'brown');T(920,.12,.023,'sine',.07,520);}
      else if(theme==='ocean'){N(.18,1500,.06,'bandpass');T(620,.14,.03,'sine',.05,360);}
      else if(theme==='desert'){N(.2,900,.05,'lowpass',0,'brown');T(520,.13,.028,'sine',.05,300);}
      else{N(.14,1700,.07,'bandpass');T(300,.15,.035,'triangle',.035,190);}return;
    }
    if(name==='resolve'){
      if(theme==='space'){[480,640,850].forEach((f,i)=>T(f,.12,.045,'sine',i*.075));N(.1,2100,.04,'bandpass',.13);}
      else if(theme==='forest'){[587,784,1174].forEach((f,i)=>T(f,.24,.035,'sine',i*.09));}
      else if(theme==='ocean'){[392,523,659].forEach((f,i)=>T(f,.18,.04,'sine',i*.08));}
      else if(theme==='desert'){[330,440,554].forEach((f,i)=>T(f,.2,.038,'sine',i*.08));}
      else{N(.13,1250,.075,'bandpass');T(440,.16,.035,'triangle',.06,660);}return;
    }
    if(name==='launch'){N(.65,750,.15,'lowpass',0,'brown');T(66,.6,.075,'sine',0,115);return;}
    if(name==='bloom'){[784,988,1174,1568].forEach((f,i)=>T(f,.45,.035,'sine',i*.065));return;}
    if(name==='complete'){
      const notes=theme==='space'?[523.25,659.25,783.99,1046.5]:theme==='forest'?[587.33,783.99,987.77,1174.66]:theme==='ocean'?[392,493.88,587.33,783.99]:theme==='desert'?[349.23,440,523.25,659.25]:[440,554.37,659.25,880];
      notes.forEach((f,i)=>{T(f,theme==='forest'?.63:.48,.08,theme==='cats'?'triangle':'sine',i*.09);if(theme==='space')T(f*2,.25,.013,'sine',i*.09);});
      if(theme==='cats')meow(ch,l*.6,pan,.9);return;
    }
  }
  const EVENTS=new Set(['step','pickup','putdown','click','release','jump','land','incident','resolve','complete','charge','launch','meteor','bird','bloom','meow','box-open','assemble']);
  const LIMITS={step:.1,pickup:.11,putdown:.12,click:.06,release:.06,jump:.07,land:.1,incident:.55,resolve:.8,complete:1.2,charge:.13,launch:1,meteor:1,bird:1.1,bloom:.8,meow:1.2,'box-open':.8,assemble:.13};
  function createLoop(ch,name){
    const context=bus.context,output=context.createGain(),nodes=[output],sources=[];output.gain.value=.00001;output.connect(ensureOutput(ch));
    function layer(kind,freq,amp,type='lowpass',modulation=0){
      const source=kind==='tone'?context.createOscillator():context.createBufferSource(),gain=context.createGain();
      if(kind==='tone'){source.type='sine';source.frequency.value=freq;source.connect(gain);}else{
        source.buffer=noiseBuffer(kind);source.loop=true;const filter=context.createBiquadFilter();filter.type=type;filter.frequency.value=freq;filter.Q.value=.6;source.connect(filter);filter.connect(gain);nodes.push(filter);
      }
      gain.gain.value=amp;gain.connect(output);nodes.push(source,gain);sources.push(source);
      if(modulation){const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=modulation;depth.gain.value=amp*(name==='purr'?.6:.2);lfo.connect(depth);depth.connect(gain.gain);lfo.start();nodes.push(lfo,depth);sources.push(lfo);}
      source.start();
    }
    if(name==='ambience'){
      if(ch.theme==='space'){layer('brown',260,.055);layer('tone',58,.016);}
      else if(ch.theme==='forest')layer('brown',1150,.07,'lowpass',.21);
      else if(ch.theme==='ocean'){layer('brown',320,.05);layer('white',1300,.02,'bandpass',.3);layer('tone',60,.014);}
      else if(ch.theme==='desert'){layer('brown',480,.04,'lowpass',.5);layer('tone',55,.012);}
      else layer('brown',290,.023,'lowpass',.16);
    }else if(name==='water')layer('white',1900,.065,'bandpass',5.4);
    else if(name==='rain'){layer('white',1550,.05,'bandpass',.63);layer('brown',650,.035);}
    else if(name==='thrust'){layer('brown',1050,.19,'lowpass',7.2);layer('tone',64,.025);}
    else if(name==='purr'){layer('brown',210,.068,'lowpass',19);layer('tone',45,.012);}
    const loop={name,output,nodes,sources,timer:0};ch.loops.set(name,loop);return loop;
  }
  const LOOPS=new Set(['ambience','water','rain','thrust','purr']);
  function reconcile(ch){
    if(!enabled(ch)||!running())return;
    ensureOutput(ch);
    for(const [name,level] of ch.wanted){const loop=ch.loops.get(name)||createLoop(ch,name);ramp(loop.output.gain,level,.08);}
  }
  function create(theme,options={}){
    if(!['space','forest','cats','ocean','desert'].includes(theme))throw new Error('Unknown audio theme: '+theme);
    clearTimeout(bus.closeTimer);installListeners();
    const ch={id:++bus.sequence,theme,factory:options.contextFactory,context:null,output:null,paused:false,dead:false,
      voices:new Set(),loops:new Map(),wanted:new Map(),last:new Map(),events:0,eventCounts:{},lastEvent:null};
    bus.channels.add(ch);
    const api={
      activate(){
        if(ch.dead)return Promise.resolve(false);
        if(bus.active&&bus.active!==ch)quiet(bus.active);bus.active=ch;
        const context=ensureContext(ch);if(!context)return Promise.resolve(false);ensureOutput(ch);refresh();
        if(context.state==='running'){bus.unlocked=true;reconcile(ch);return Promise.resolve(true);}
        if(!bus.unlocking){
          // Call resume in the gesture stack, rather than a later microtask (Safari).
          let resumed;try{resumed=context.resume();}catch(_){resumed=Promise.reject(_);}
          bus.unlocking=Promise.resolve(resumed).then(()=>{bus.unlocked=context.state==='running';refresh();return bus.unlocked;}).catch(()=>{for(const item of bus.channels)quiet(item);return false;}).then(value=>{bus.unlocking=null;return value;});
        }
        return bus.unlocking;
      },
      play(name,options={}){
        if(!EVENTS.has(name)||!enabled(ch))return false;
        // A trusted click may schedule its first tiny response while resume resolves.
        if(!running()&&!(bus.unlocking&&['click','jump','release','meow','bird'].includes(name)))return false;
        const t=now(),limit=name==='step'&&theme==='forest'?.14:LIMITS[name];
        if(ch.last.has(name)&&t-ch.last.get(name)<limit)return false;
        ch.last.set(name,t);ch.events++;ch.eventCounts[name]=(ch.eventCounts[name]||0)+1;ch.lastEvent=name;
        try{recipe(ch,name,options);return true;}catch(_){stopVoices(ch);return false;}
      },
      loop(name,on,options={}){
        if(ch.dead||!LOOPS.has(name))return false;
        if(!on){ch.wanted.delete(name);stopLoop(ch,name);return false;}
        ch.wanted.set(name,clamp(options.level===undefined?1:Number(options.level)||0,0,1.5));
        if(enabled(ch)&&running())reconcile(ch);return ch.loops.has(name);
      },
      setPaused(value){
        const next=!!value;if(next===ch.paused)return;ch.paused=next;
        if(next)quiet(ch);refresh();
      },
      reset(){stopVoices(ch);for(const name of [...ch.loops.keys()])stopLoop(ch,name);ch.wanted.clear();ch.last.clear();ch.lastEvent=null;},
      destroy(){
        if(ch.dead)return;ch.dead=true;quiet(ch);ch.wanted.clear();bus.channels.delete(ch);if(bus.active===ch)bus.active=null;
        const output=ch.output;setTimeout(()=>disconnect(output),140);
        if(!bus.channels.size){const context=bus.context;bus.closeTimer=setTimeout(()=>{
          if(bus.channels.size||bus.context!==context)return;
          if(context&&context.close)Promise.resolve(safe(()=>context.close())).catch(()=>{});
          disconnect(bus.master);disconnect(bus.compressor);bus.context=null;bus.master=null;bus.compressor=null;bus.noise={};bus.unlocked=false;bus.unlocking=null;
        },180);}
      },
      stats(){return {active:bus.active===ch,unlocked:bus.unlocked,muted:bus.muted,paused:ch.paused,hidden:bus.hidden,
        contextState:bus.context?bus.context.state:'locked',events:ch.events,eventCounts:{...ch.eventCounts},lastEvent:ch.lastEvent,
        voices:ch.voices.size,loops:[...ch.loops.keys()]};}
    };
    ch.api=api;return api;
  }
  const api={create,setMuted,toggleMuted(){setMuted(!bus.muted);return bus.muted;},stats(){return {muted:bus.muted,hidden:bus.hidden,unlocked:bus.unlocked,contextState:bus.context?bus.context.state:'locked',channels:bus.channels.size,activeTheme:bus.active?bus.active.theme:null};}};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ThemedAudio=api;
})(typeof window!=='undefined'?window:globalThis);
