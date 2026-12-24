/* Original procedural Canvas artwork and animation. No external assets. */
(function (root) {
  'use strict';
  const W = 352, H = 88, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const rnd = n => { const v = Math.sin(n * 127.1 + 71.7) * 43758.5453; return v - Math.floor(v); };
  const rect = (g, x, y, w, h, c) => { if (w <= 0 || h <= 0) return; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); };
  // --- Color helpers: parse #rgb / #rrggbb / #rrggbbaa, relative luminance, ---
  // and an ink color that contrasts against the given background.
  function hexRgb(color) {
    let c = String(color || '').trim();
    if (c.startsWith('rgb')) { const m = c.match(/(\d+)[,\s]+(\d+)[,\s]+(\d+)/); if (m) return [+m[1], +m[2], +m[3]]; return [255,255,255]; }
    c = c.replace('#', '');
    if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
    const n = parseInt(c.slice(0, 6), 16);
    if (Number.isNaN(n)) return [255,255,255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(color) {
    const [r,g,b] = hexRgb(color);
    return (0.2126*r + 0.7152*g + 0.0722*b) / 255;
  }
  function inkOn(color) { return luminance(color) > 0.62 ? '#22303a' : '#f4f7f2'; }
  const logoImgCache = {};
const logoCacheKeys = [];
const LOGO_CACHE_MAX = 8;
function cacheLogo(key, img) {
  if (key in logoImgCache) return;
  logoImgCache[key] = img;
  logoCacheKeys.push(key);
  while (logoCacheKeys.length > LOGO_CACHE_MAX) {
    delete logoImgCache[logoCacheKeys.shift()];
  }
}
  function drawBrand(g, cfg, cx, y, width, scale=1) {
    const name = String(cfg.brandName || '').trim();
    const tag = String(cfg.tagline || '').trim();
    if (!name && !tag) return;
    const ink = inkOn(cfg.background);
    const logo = String(cfg.logo || '').trim();
    g.save();
    g.textBaseline = 'middle';
    const nameFont = `700 ${13*scale}px system-ui,sans-serif`;
    const tagFont = `${10*scale}px system-ui,sans-serif`;
    g.font = nameFont;
    const nameW = name ? g.measureText(name).width : 0;
    g.font = tagFont;
    const tagW = tag ? g.measureText(tag).width : 0;
    const textW = Math.max(nameW, tagW);
    const hasCharLogo = !!(logo && !logo.startsWith('data:'));
    const hasImageLogo = logo.startsWith('data:');
    const logoBox = (hasCharLogo || hasImageLogo) ? 26*scale : 0;
    const totalW = logoBox + textW;
    const barW = Math.min(width, totalW + 30*scale);
    const barH = tag ? 30*scale : 22*scale;
    const barX = cx - barW/2, barY = y - barH/2;
    g.fillStyle = cfg.background;
    g.beginPath(); g.roundRect(barX, barY, barW, barH, 8*scale); g.fill();
    let tx = barX + 15*scale;
    if (hasCharLogo) {
      const r = 10*scale;
      g.fillStyle = cfg.frame[0] || ink;
      g.beginPath(); g.arc(barX + 15*scale + r, y, r, 0, TAU); g.fill();
      g.fillStyle = ink; g.font = `700 ${12*scale}px system-ui,sans-serif`;
      g.textAlign = 'center'; g.fillText(logo.slice(0,1), barX + 15*scale + r, y + .5);
      tx = barX + 15*scale + r*2 + 8*scale;
    } else if (hasImageLogo) {
      const r = 10*scale, lx = barX + 15*scale + r;
      g.fillStyle = cfg.frame[0] || ink;
      g.beginPath(); g.arc(lx, y, r, 0, TAU); g.fill();
      let img = logoImgCache[logo];
      if (img === undefined && typeof Image !== 'undefined') {
        img = new Image(); img.src = logo;
        const done = () => { cacheLogo(logo, img); };
        img.onload = done; img.onerror = done;
        cacheLogo(logo, img);
      }
      if (img && img.complete && img.naturalWidth) {
        g.save();
        g.beginPath(); g.arc(lx, y, r-1.5*scale, 0, TAU); g.clip();
        const s = Math.min((r-1.5*scale)*2/img.naturalWidth, (r-1.5*scale)*2/img.naturalHeight);
        const iw = img.naturalWidth*s, ih = img.naturalHeight*s;
        g.drawImage(img, lx-iw/2, y-ih/2, iw, ih);
        g.restore();
      }
      tx = barX + 15*scale + r*2 + 8*scale;
    }
    g.textAlign = 'left';
    if (name) {
      g.fillStyle = ink; g.font = nameFont; g.fillText(name, tx, tag ? y - 7*scale : y);
      if (tag) { g.fillStyle = ink; g.globalAlpha = .72; g.font = tagFont; g.fillText(tag, tx, y + 8*scale); }
    } else if (tag) {
      g.fillStyle = ink; g.globalAlpha = .8; g.font = tagFont; g.fillText(tag, tx, y);
    }
    g.restore();
  }
  // Decode a brand image data URL before an off-screen frame export so the
  // logo is painted into the frame (browser only; Node resolves immediately).
  async function decodeBrandImage(dataUrl) {
    if (!dataUrl || typeof Image === 'undefined') return;
    await new Promise(res => {
      const img = new Image();
      img.onload = res; img.onerror = res;
      img.src = dataUrl;
    });
  }
  function poly(g, points, c) { g.fillStyle = c; g.beginPath(); points.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y)); g.closePath(); g.fill(); }
  function oval(g, x, y, rx, ry, c) {
    if (rx < .25 || ry < .25) return;
    g.fillStyle = c;
    for (let yy = -Math.ceil(ry); yy <= ry; yy++) {
      const xx = Math.sqrt(Math.max(0, 1 - yy * yy / (ry * ry))) * rx;
      g.fillRect(Math.round(x - xx), Math.round(y + yy), Math.max(1, Math.round(xx * 2)), 1);
    }
  }
  function line(g, x0, y0, x1, y1, c, width = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1-x0), dy = -Math.abs(y1-y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; i < 1200; i++) { rect(g,x0,y0,width,width,c); if (x0===x1 && y0===y1) break; const e = err*2; if(e>=dy){err+=dy;x0+=sx;} if(e<=dx){err+=dx;y0+=sy;} }
  }
  function round(g, x, y, w, h, r, fill, stroke) {
    g.beginPath(); g.roundRect(x,y,w,h,r);
    if(fill){g.fillStyle=fill;g.fill();} if(stroke){g.strokeStyle=stroke;g.stroke();}
  }
  function gradient(g, top, bottom, height = H) { const v=g.createLinearGradient(0,0,0,height);v.addColorStop(0,top);v.addColorStop(1,bottom);return v; }
  const DIGITS = {
    '0':['01110','10001','10011','10101','11001','10001','01110'],
    '1':['00100','01100','00100','00100','00100','00100','01110'],
    '2':['01110','10001','00001','00010','00100','01000','11111'],
    '3':['11110','00001','00001','01110','00001','00001','11110'],
    '4':['00010','00110','01010','10010','11111','00010','00010'],
    '5':['11111','10000','10000','11110','00001','00001','11110'],
    '6':['01110','10000','10000','11110','10001','10001','01110'],
    '7':['11111','00001','00010','00100','01000','01000','01000'],
    '8':['01110','10001','10001','01110','10001','10001','01110'],
    '9':['01110','10001','10001','01111','00001','00001','01110'],
    '%':['11001','11010','00010','00100','01000','01011','10011']
  };
  function number(g, value, x, y, color, scale = 1) {
    const text=Math.round(clamp(value)*100)+'%';
    const width=[...text].reduce((n,ch)=>n+DIGITS[ch][0].length+1,0)-1;
    let xx=Math.round(x-width*scale/2);
    for(const ch of text){const rows=DIGITS[ch];rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='1')rect(g,xx+i*scale,y+j*scale,scale,scale,color);}));xx+=(rows[0].length+1)*scale;}
  }
  function sign(g, p, x, y, theme) {
    const pal=(cfgOf(theme).palette&&cfgOf(theme).palette.sign)||['#8f725d','#fff3db','#fff9eb','#725542','#fff8e9','#b49c73'];
    rect(g,x-24,y,48,15,pal[0]);rect(g,x-23,y+1,46,13,pal[1]);rect(g,x-21,y+2,42,10,pal[2]);
    number(g,p,x,y+4,pal[3],1);
    rect(g,x-22,y+2,1,1,pal[4]);rect(g,x+21,y+12,1,1,pal[5]);
  }
  function sparks(g,x,y,t,colors,count=8,radius=12) {
    for(let i=0;i<count;i++){const u=(t*.65+rnd(i+77))%1,a=rnd(i+7)*TAU;rect(g,x+Math.cos(a)*radius*u,y+Math.sin(a)*radius*u-u*4,1,1,colors[i%colors.length]);}
  }

  // Each character has its own feet, hit area and short physical reaction.
  function bubble(g,x,y,kind='!') {
    rect(g,x-4,y-8,9,9,'#fff5d6');rect(g,x-5,y-7,11,7,'#fff5d6');
    poly(g,[[x-2,y],[x-2,y+3],[x+1,y]],'#fff5d6');
    if(kind==='!'){rect(g,x,y-6,1,3,'#785c46');rect(g,x,y-2,1,1,'#785c46');}
    else {rect(g,x-1,y-6,3,1,'#785c46');rect(g,x+1,y-5,1,2,'#785c46');rect(g,x,y-3,1,1,'#785c46');rect(g,x,y-1,1,1,'#785c46');}
  }
  function arrow(g,x,y,t,color='#ffe9a1') {
    y+=Math.sin(t*5)*2;rect(g,x-2,y-10,5,6,color);poly(g,[[x-5,y-5],[x+6,y-5],[x,y+1]],color);
  }
  // Theme-specific tap beat: a small icon floats above the just-tapped character
  // for a short beat. Wired into the story state via tapActor/tapAge so the five
  // scenes stay isolated; this is the A-1 dedicated beat hook.
  function drawTapIcon(g, theme, x, y) {
    if(theme==='space'){
      rect(g,x-4,y-3,8,6,'#dceef0');rect(g,x-4,y-3,8,1,'#7fb6c4');rect(g,x-.75,y-2,1.5,4,'#526a7d');
    }else if(theme==='cats'){
      rect(g,x-4,y-3,8,6,'#c98f52');rect(g,x-4,y-3,8,1,'#a78c77');rect(g,x-.75,y-3,1.5,6,'#f4e4c8');
    }else if(theme==='forest'){
      poly(g,[[x,y-5],[x+3,y],[x,y+4],[x-3,y]],'#699363');rect(g,x-.5,y-3,1,5,'#3f714c');
    }else if(theme==='ocean'){
      oval(g,x,y,3,3,'rgba(179,231,238,.9)');oval(g,x+4,y-4,1.5,1.5,'rgba(179,231,238,.7)');
    }else{
      poly(g,[[x,y-5],[x+3,y],[x+2,y+3],[x-2,y+3],[x-3,y]],'#e9c98f');
    }
  }
  function tapBeat(st, id) { return (st && st.tapActor === id && st.tapAge < .9) ? 1 - st.tapAge / .9 : 0; }
  // A-1 body pose beat: when a character is just tapped, its own body makes a
  // dedicated motion (raised arm / tail-up / lift bubbles / head lift) in the
  // local actor frame. This is the on-body counterpart to the floating icon
  // above; driven entirely by tapAge so the five scenes stay isolated.
  function drawTapPose(g, theme, beat) {
    const s = Math.sin(beat * Math.PI); // 0 -> 1 -> 0 swing envelope
    if(theme==='space'){
      line(g,-4,-4,-9,-10-3*s,'#f5edd8',2);
      rect(g,-10,-12-3*s,3,3,'#f6aa5b');
    }else if(theme==='cats'){
      line(g,-6,-5,-10,-11-2*s,'#b8937a',2);
      poly(g,[[-10,-13],[-8,-10],[-12,-10]],'#b8937a');
    }else if(theme==='forest'){
      line(g,4,-5,9,-11-3*s,'#efc995',2);
      rect(g,8,-13-3*s,3,3,'#b8cc89');
    }else if(theme==='ocean'){
      for(let i=0;i<3;i++){
        const u=beat*0.6+i*.2,bx=-14+i*5,by=-8-u*10;
        oval(g,bx,by,1.6,1.6,'rgba(179,231,238,.9)');
      }
    }else{
      line(g,-3,-10,-7,-17-2*s,'#c88a54',2);
      oval(g,-8,-19-2*s,3,2,'#b87a46');
    }
  }
  function actor(g,e,id,x,y,draw,opts={}) {
    const reaction=e&&e.reactions&&e.reactions[id],a=reaction?reaction.age:10;
    const u=clamp((a-.08)/.58),jump=a<.08?0:Math.sin(u*Math.PI)*(opts.hop||16);
    const squeeze=a<.08?-.22*Math.sin(a/.08*Math.PI):a>.66&&a<.88?-.15*Math.sin((a-.66)/.22*Math.PI):0;
    const stretch=a>=.08&&a<.66?.13*Math.sin(u*Math.PI):squeeze;
    const h=opts.h||24,w=opts.w||23, yy=y-jump;
    if(e)e.actors.push({id,x,y:yy,w,h,kind:opts.kind||'actor',carrying:!!opts.carrying});
    if(jump>0)oval(g,x,y+4,Math.max(2,7-jump*.2),1.5,'rgba(30,42,37,.25)');
    g.save();g.translate(Math.round(x),Math.round(yy));g.scale(1-stretch*.5,1+stretch);
    if(a<.66)g.rotate(Math.sin(a*13)*.06);
    const st=e&&e.story;
    const beat=tapBeat(st,id);
    draw(a<.9);
    if(beat>0)drawTapPose(g,e.theme,beat);
    g.restore();
    if(a<1.15)bubble(g,x+4,yy-h-2);
    if(st&&st.tapActor===id&&st.tapAge<.9){
      const ta=st.tapAge,rise=ta*6,alpha=1-ta/.9;
      g.save();g.globalAlpha=alpha;
      drawTapIcon(g,e.theme,x,yy-h-10-rise);
      g.restore();
    }
    if(e&&e.hoverActor===id&&a>1.15){rect(g,x-3,y+5,6,1,'rgba(255,247,211,.8)');}
  }
  function hotspot(e,id,x,y,w,h,kind='prop') {if(e)e.actors.push({id,x,y,w,h,kind});}
  function progressStory(theme) {
    return {theme,p:0,raw:0,phase:'work',age:0,clock:0,event:-1,events:0,nudges:0,idle:0,done:0,boost:0,lastBoost:-1,combo:0,lastTap:0,tapActor:null,tapKind:null,tapAge:1,collect:0,collectTotal:PLAY_TOTAL,collectBoost:0,celebrate:0};
  }
  // Central theme parameter table: colors, pacing and completion stop are
  // exposed here so the later workshop / customization layer can read and
  // override them without touching the scene draw functions.
  const THEME_CONFIG = {
    space:  { name:'太空补给站', background:'#0d1727', frame:['#627f90','#dae3dc','#526a7d','#152b3d'], shadow:'rgba(0,0,0,.38)',      duration:26, stop:.97, speed:1, brandName:'', tagline:'', logo:'',
      palette:{ sign:['#09131e','#b1e4ea','#102934','#b9fff0','#eaffff','#36575d'], crew:['#d37b3c','#498b8c','#77799f','#a38b42'], fish:['#beddd7','#76afbc','#e5eee0'] } },
    forest: { name:'森林生长',   background:'#e6ebe0', frame:['#fff9e9','#f5f0d9','#d9d7bd','#909d82'], shadow:'rgba(70,86,58,.2)',  duration:30, stop:.95, speed:1, brandName:'', tagline:'', logo:'',
      palette:{ sign:['#795d3d','#e9e7bc','#f9edcc','#426548','#fff8e9','#b49c73'], pine:['#426c52','#527d58','#699363','#87aa78'], tree:['#3f714c','#5c8b50','#85a65c','#abc277'], blossom:['#fae3d9','#f3bcaf','#f4d98b','#e9c8d8','#fff0ce'] } },
    cats:   { name:'猫咪搬家',   background:'#eee2d8', frame:['#fff6e7','#f6e7d2','#d9bfa6','#a78c77'], shadow:'rgba(104,75,49,.2)', duration:28, stop:.98, speed:1, brandName:'', tagline:'', logo:'',
      palette:{ sign:['#8f725d','#fff3db','#fff9eb','#725542','#fff8e9','#b49c73'], coat:['#d79256','#929e9c','#f4e4c8','#aa8170'] } },
    ocean:  { name:'深海巡航',   background:'#0e3a52', frame:['#7fb6c4','#dceef0','#4f8aa0','#143a4e'], shadow:'rgba(2,20,30,.38)',  duration:27, stop:.96, speed:1, brandName:'', tagline:'', logo:'',
      palette:{ sign:['#0c2f44','#d9f2f1','#123c4c','#9fe6e0','#eaffff','#36575d'], fish:['#f2c98a','#8fd0d8','#e8a88a'], school:['#16506b'] } },
    desert: { name:'沙漠驼队',   background:'#c98f52', frame:['#f3dfb4','#fbe7bf','#d9a86a','#8a5f38'], shadow:'rgba(80,50,20,.3)',   duration:27, stop:.96, speed:1, brandName:'', tagline:'', logo:'',
      palette:{ sign:['#7a5530','#fbe7bf','#e9c48a','#7a5530','#fff8e9','#b49c73'], fish:['#e9c98f','#d9a86a','#f7e6c2'] } }
  };
  const STOPS=Object.fromEntries(Object.entries(THEME_CONFIG).map(([k,v])=>[k,v.stop]));
  // Runtime overrides for the later workshop / branding layer: the baseline
  // THEME_CONFIG stays untouched; patches are validated against a whitelist and
  // merged on top, then reflected back into the derived THEMES/STOPS tables.
  const OVERRIDES={};
  const OVERRIDE_KEYS=['name','background','frame','shadow','duration','stop','speed','brandName','tagline','logo'];
  function cfgOf(theme){ const base=THEME_CONFIG[theme]||{}; return Object.assign({},base,OVERRIDES[theme]||{}); }
  function patchTheme(theme,patch) {
    if(!THEME_CONFIG[theme]||!patch||typeof patch!=='object') return false;
    const next=Object.assign({},OVERRIDES[theme]||{});
    for(const key of OVERRIDE_KEYS) {
      if(!(key in patch)) continue;
      const v=patch[key];
      if(key==='frame') {
        if(Array.isArray(v)&&v.length===4&&v.every(c=>typeof c==='string'&&c)) next.frame=v.slice();
      } else if(key==='duration'||key==='speed') {
        if(typeof v==='number'&&isFinite(v)&&v>0) next[key]=v;
      } else if(key==='stop') {
        if(typeof v==='number'&&isFinite(v)&&v>=0&&v<=1) next.stop=v;
      } else if(key==='brandName'||key==='tagline'||key==='logo') {
        if(typeof v==='string') next[key]=v;
      } else if(typeof v==='string'&&v) {
        next[key]=v;
      }
    }
    if(Object.keys(next).length) OVERRIDES[theme]=next; else delete OVERRIDES[theme];
    const cfg=cfgOf(theme), tm=THEMES[theme];
    if(tm) { tm.name=cfg.name; tm.background=cfg.background; tm.frame=cfg.frame; tm.shadow=cfg.shadow; tm.duration=cfg.duration; }
    STOPS[theme]=cfg.stop;
    return true;
  }
  function clearThemeOverride(theme) {
    if(!THEME_CONFIG[theme]) return false;
    delete OVERRIDES[theme];
    const cfg=cfgOf(theme), tm=THEMES[theme];
    if(tm) { tm.name=cfg.name; tm.background=cfg.background; tm.frame=cfg.frame; tm.shadow=cfg.shadow; tm.duration=cfg.duration; }
    STOPS[theme]=cfg.stop;
    return true;
  }
  // Playful tap boost: an in-progress tap nudges the bar a little further.
  // Cooldown keeps rapid tapping from filling the bar instantly; the boost
  // only applies during the automatic 'work' phase and never overrides the
  // incident / stuck / resolve pacing.
  const BOOST_ACTOR=.011, BOOST_BAR=.007, BOOST_COOLDOWN=.25, COMBO_WINDOW=.9, COMBO_MAX=5;
  // Stage narrative labels shared by the app shell, extension and web host.
  const STAGE_LABEL = { idle:'等待…', loading:'加载中', queued:'排队中', offline:'离线待命', paused:'已暂停', complete:'完成', interrupted:'已中断' };
  function boostStory(s, amount, now=0) {
    if(s.phase!=='work')return false;
    if(now-s.lastBoost<BOOST_COOLDOWN)return false;
    const combo=(now-s.lastTap<=COMBO_WINDOW)?Math.min(COMBO_MAX,(s.combo||0)+1):1;
    s.combo=combo;s.lastTap=now;
    const stop=STOPS[s.theme];
    const bonus=1+.08*(combo-1);
    const boosted=amount*bonus;
    s.raw=Math.min(stop, s.raw+boosted);
    s.p=Math.floor((s.raw+1e-6)*100)/100;
    s.lastBoost=now;s.boost=(s.boost||0)+boosted;
    return true;
  }
  function nudgeStory(s) {
    if(s.phase!=='stuck')return false;
    s.nudges++;s.idle=0;
    if(s.nudges>=3){s.phase='resolve';s.age=0;}
    return true;
  }
  // Playful collectible loop (A-1 minimal closed loop): three themed parcels
  // sit in the top band; tapping one collects it, counts toward the loop, and
  // contributes a small progress boost paced by the same cooldown/stop guards.
  // This is an additive layer on the existing interaction skeleton; it does not
  // touch the scene draw functions or the auto-completion pacing.
  const PLAY_TOTAL=3, COLLECT_BOOST=.016;
  const PLAY_SLOTS=[{x:58,y:12},{x:176,y:11},{x:294,y:12}];
  const PLAY_KIND={space:'补给箱',cats:'纸箱',forest:'种子',ocean:'气泡囊',desert:'水囊'};
  function createPlayTargets(theme) {
    const kind=PLAY_KIND[theme]||'包裹';
    return PLAY_SLOTS.map((s,i)=>({id:theme+'-play-'+i,x:s.x,y:s.y,w:12,h:9,kind,collected:false,age:0}));
  }
  function playTargetAt(q,targets) {
    if(!Array.isArray(targets))return null;
    for(const t of targets){
      if(t.collected)continue;
      if(q.x>=t.x-t.w/2&&q.x<=t.x+t.w/2&&q.y>=t.y-t.h/2&&q.y<=t.y+t.h/2)return t;
    }
    return null;
  }
  function collectPlayTarget(story,target,now=0) {
    if(!target||target.collected)return false;
    if(story.phase!=='work')return false;
    if(now-story.lastBoost<BOOST_COOLDOWN)return false;
    target.collected=true;target.age=0;
    story.collect=(story.collect||0)+1;
    const stop=STOPS[story.theme];
    const boosted=Math.min(COLLECT_BOOST,Math.max(0,stop-story.raw));
    story.raw=Math.min(stop,story.raw+boosted);
    story.collectBoost=(story.collectBoost||0)+boosted;
    story.p=Math.floor((story.raw+1e-6)*100)/100;
    story.lastBoost=now;
    if(story.collect>=story.collectTotal)story.celebrate=1;
    return true;
  }
  function advancePlayTargets(targets,dt) {
    if(!Array.isArray(targets))return targets;
    for(const t of targets)if(t.collected)t.age+=dt;
    for(let i=targets.length-1;i>=0;i--)if(targets[i].collected&&targets[i].age>.45)targets.splice(i,1);
    return targets;
  }
  function drawParcelMark(g,body,band,ink) {
    rect(g,-6,-4,12,9,body);
    rect(g,-1,-4,2,9,band);
    rect(g,-6,-1,12,1,band);
    rect(g,-6,-4,12,1,band);
    // light outline to lift the parcel off the busy background
    rect(g,-6,-4,1,9,ink);rect(g,5,-4,1,9,ink);
    rect(g,-6,-4,12,1,ink);rect(g,-6,4,12,1,ink);
  }
  function drawPlayTargets(g,e,t) {
    if(!e||!Array.isArray(e.targets))return;
    const cfg=cfgOf(e.theme);
    const body=cfg.frame[0],band=cfg.frame[1],ink=inkOn(cfg.background);
    for(const q of e.targets){
      if(q.collected){
        const u=clamp(q.age/.45),rise=u*10,scale=1-u*.8,alpha=1-u;
        g.save();g.globalAlpha=alpha;
        g.translate(Math.round(q.x),Math.round(q.y-rise));g.scale(scale,scale);
        drawParcelMark(g,body,band,ink);g.restore();
      }else{
        const bob=Math.sin(t*2+q.x)*1.2;
        g.save();g.translate(Math.round(q.x),Math.round(q.y+bob));
        drawParcelMark(g,body,band,ink);g.restore();
      }
    }
    g.save();g.textBaseline='middle';g.textAlign='right';g.font='700 10px system-ui,sans-serif';
    g.fillStyle=ink;
    g.fillText((e.story.collect||0)+'/'+(e.story.collectTotal||PLAY_TOTAL),W-6,7);
    g.restore();
  }
  function advanceStory(s,dt,speed=(cfgOf(s.theme).speed||1)) {
    s.clock+=dt;s.age+=dt;s.idle+=dt;s.tapAge=(s.tapAge??1)+dt;
    if(s.combo&&s.clock-s.lastTap>COMBO_WINDOW) s.combo=0;
    const duration=THEMES[s.theme].duration,stop=STOPS[s.theme];
    if(s.phase==='work'){
      s.raw+=dt*speed/duration*(.86+.3*Math.sin(s.clock*2.9)**2);
      const marks=[.31,.65];
      if(s.events<2&&s.raw>=marks[s.events]){
        s.raw=marks[s.events];s.event=s.events++;s.phase='incident';s.age=0;
      }else if(s.raw>=stop){s.raw=stop;s.phase='stuck';s.age=0;s.idle=0;}
      s.p=Math.floor((s.raw+1e-6)*100)/100;
    }else if(s.phase==='incident'){
      if(s.age>3.3){s.phase='work';s.age=0;}
    }else if(s.phase==='stuck'){
      // The story resolves itself after a short pause. Clicking can only help sooner.
      s.nudges=Math.max(s.nudges,Math.min(2,Math.floor(s.age/.8)));
      if(s.age>=2.5){s.nudges=3;s.phase='resolve';s.age=0;}
    }else if(s.phase==='resolve'){
      s.p=mix(stop,1,smooth(s.age/2));
      if(s.age>=2){s.phase='complete';s.age=0;s.p=1;s.done=0;}
    }else if(s.phase==='complete'){
      s.done=s.age;
      if(s.age>(s.theme==='cats'?12:8.5))Object.assign(s,progressStory(s.theme));
    }
    return s;
  }
  function confetti(g,t,colors) {
    for(let i=0;i<33;i++){const u=(t*.36+rnd(i+55))%1;g.globalAlpha=Math.min(1,(1-u)*2);rect(g,22+rnd(i+2)*310+Math.sin(t*3+i)*8,3+u*70,2,1+i%2,colors[i%colors.length]);}g.globalAlpha=1;
  }
  function debris(g,e,t) {
    if(!e)return;
    for(const q of e.drops||[]){const a=q.age;if(a>1.3)continue;const x=q.x+q.dir*a*23,y=Math.min(73,q.y-8-a*37+a*a*70);
      g.save();g.translate(x,y);g.rotate(a*5*q.dir);if(q.kind==='space')parcel(g,-4,-4,7,8);else if(q.kind==='cats')parcel(g,-5,-4,10,8);else{oval(g,0,0,2,3,'#c8a269');}g.restore();
      if(a>.7&&a<1.1)for(let i=0;i<4;i++)rect(g,x+(i-2)*4,74-(a-.7)*8,1,1,'#d9c59d');
    }
    for(const q of e.ripples||[]){const u=q.age/.8;if(u>=1)continue;g.globalAlpha=1-u;for(let i=0;i<9;i++){const angle=i/9*TAU;rect(g,q.x+Math.cos(angle)*u*18,q.y+Math.sin(angle)*u*11,1,1,e.theme==='space'?'#b0f4dc':e.theme==='forest'?'#f7eabb':'#f4c599');}g.globalAlpha=1;}
  }

  /* ---------------- Space: a working orbital refuelling station ---------------- */
  const SPACE_PICKUP_X=29, SPACE_OUT_Y=64, SPACE_RETURN_Y=75;
  const spaceDeliveryX=p=>clamp(19+183*clamp(p)-8,35,194);
  function createSpaceCrew() {
    return {
      couriers:Array.from({length:4},(_,i)=>({
        id:i===0?'astronaut-cargo':'astronaut-hauler-'+(i+1),
        x:SPACE_PICKUP_X+i*35,y:SPACE_RETURN_Y+(i%2),dir:-1,
        phase:'return',timer:0,gait:i*.7,walking:false,carrying:false,
        speed:25+i*1.7,dropX:0,dropProgress:0,deliveries:0,kit:i
      })),
      engineer:{x:226,y:65,dir:-1,gait:0,walking:false},
      robot:{x:216,y:65,dir:1,gait:0,walking:false}
    };
  }
  function walkTo(w,x,y,speed,dt) {
    const dx=x-w.x,dy=y-w.y,distance=Math.hypot(dx,dy),step=Math.min(distance,speed*dt);
    w.walking=distance>.02;
    if(distance>0){w.x+=dx/distance*step;w.y+=dy/distance*step;w.gait+=step/24;if(Math.abs(dx)>.1)w.dir=dx>0?1:-1;}
    return distance<=speed*dt+.0001;
  }
  function advanceSpaceCrew(crew,story,dt,speed=1) {
    // Simulation owns coordinates. Scene changes only change destinations.
    const incident=story.phase==='incident',complete=story.phase==='complete';
    const travelDt=dt*speed,front=spaceDeliveryX(story.p);
    for(const [i,w] of crew.couriers.entries()){
      w.walking=false;
      const pace=w.speed*(incident?.58:1);
      if(complete&&!w.carrying&&w.phase!=='unload')w.phase='park';
      if(w.phase==='return'){
        if(Math.abs(w.y-SPACE_RETURN_Y)>.01)walkTo(w,w.x,SPACE_RETURN_Y,pace,travelDt);
        else {
          const ahead=crew.couriers.filter(o=>o!==w&&o.x<w.x&&(
            o.phase==='return'&&Math.abs(o.y-SPACE_RETURN_Y)<1||o.phase==='load'||o.phase==='depart'&&o.y>69
          ));
          const target=Math.max(SPACE_PICKUP_X,...ahead.map(o=>o.x+17));
          const arrived=walkTo(w,Math.min(w.x,target),SPACE_RETURN_Y,pace,travelDt);
          if(arrived&&target===SPACE_PICKUP_X){w.phase='load';w.timer=0;w.dir=1;}
        }
      }else if(w.phase==='load'){
        w.timer+=travelDt;w.dir=1;
        const blocked=crew.couriers.some(o=>o!==w&&(o.phase==='outbound'||o.phase==='unload'||o.phase==='depart')&&o.x<SPACE_PICKUP_X+17);
        if(w.timer>.5+i*.1&&!blocked){w.carrying=true;w.phase='depart';w.timer=0;}
      }else if(w.phase==='depart'){
        if(walkTo(w,SPACE_PICKUP_X,SPACE_OUT_Y+(i%2)*2,pace,travelDt)){w.phase='outbound';w.dir=1;}
      }else if(w.phase==='outbound'){
        w.dir=1;
        // Follow the live progress front, then stand still to unload there.
        const ahead=crew.couriers.filter(o=>o!==w&&o.x>w.x&&(o.phase==='outbound'||o.phase==='unload'));
        const target=Math.min(front,...ahead.map(o=>o.x-17));
        if(walkTo(w,Math.max(w.x,target),SPACE_OUT_Y+(i%2)*2,pace,travelDt)&&target===front){
          w.phase='unload';w.timer=0;w.dropX=w.x;w.dropProgress=story.p;
        }
      }else if(w.phase==='unload'){
        w.timer+=travelDt;w.dir=1;
        if(w.timer>.72){w.carrying=false;w.deliveries++;w.phase=complete?'park':'return';w.timer=0;w.dir=-1;}
      }else if(w.phase==='park'){
        if(Math.abs(w.y-SPACE_RETURN_Y)>.01)walkTo(w,w.x,SPACE_RETURN_Y,pace,travelDt);
        else walkTo(w,54+i*48,SPACE_RETURN_Y,pace,travelDt);
      }
    }
    const repair=story.phase==='stuck'||story.phase==='resolve';
    const engineerTarget=repair?237:incident&&story.event===1?183:226;
    walkTo(crew.engineer,engineerTarget,65,24,travelDt);if(!crew.engineer.walking)crew.engineer.dir=repair?1:-1;
    const robotTarget=repair?(story.phase==='resolve'?250:229+story.nudges*3):incident&&story.event===1?204:216;
    walkTo(crew.robot,robotTarget,65,22,travelDt);
    return crew;
  }
  function spaceCrewSnapshot(p,t,done) {
    // Standalone still-image rendering uses the same movement simulation.
    const crew=createSpaceCrew(),s={theme:'space',p,phase:done>0?'complete':'work',event:-1,nudges:0};
    for(let elapsed=0;elapsed<Math.min(24,t);elapsed+=1/60)advanceSpaceCrew(crew,s,1/60);
    return crew;
  }
  function astronaut(g,x,y,t,dir=1,carrying=false,cheer=false,pose={}) {
    g.save();g.translate(Math.round(x),Math.round(y));g.scale(dir,1);
    const step=pose.walking===false?0:Math.sin(t*9),bob=Math.abs(step)>.6?-1:0;g.translate(0,bob);
    const accents=[['#d37b3c','#f6aa5b'],['#498b8c','#8dd4c4'],['#77799f','#b6bce0'],['#a38b42','#e6d28a']][pose.kit||0];
    rect(g,-7,-11,4,8,accents[0]);rect(g,-6,-10,2,5,accents[1]);
    rect(g,-4,-13,9,8,'#e8e8da');rect(g,-3,-15,7,3,'#f9f7e9');rect(g,-5,-11,11,5,'#b9c4ce');
    rect(g,-2,-12,7,5,'#153448');rect(g,-1,-11,4,1,'#62b7d2');rect(g,3,-12,1,2,'#d4f7f3');
    rect(g,-3,-5,7,7,'#d8dfdf');rect(g,-2,-4,5,3,'#f6f2df');rect(g,0,-3,2,2,accents[1]);
    rect(g,-3,2,3,4+(step>0?1:0),'#a2b4c2');rect(g,2,2,3,4+(step<0?1:0),'#a2b4c2');
    rect(g,-4+(step>0?-1:0),5,5,2,'#344c61');rect(g,2+(step<0?1:0),5,5,2,'#344c61');
    if(cheer){line(g,-3,-3,-7,-8,'#f5edd8',2);line(g,4,-3,8,-9,'#f5edd8',2);}else{rect(g,4,-4,3,5,'#f0e8d5');}
    if(carrying){const lower=smooth(pose.unload||0)*6;rect(g,4,-8+lower,8,10,'#c36a34');rect(g,5,-7+lower,6,7,'#f5a151');rect(g,7,-7+lower,2,7,'#ffe0a1');rect(g,4,-3+lower*.4,3,2,'#dfebdf');}
    g.restore();
  }
  function robot(g,x,y,t,active) {
    const bob=active?Math.round(Math.sin(t*8)):0;
    oval(g,x,y+3,7,2,'#102536');rect(g,x-4,y-4+bob,9,6,'#607b8b');rect(g,x-5,y-11+bob,11,7,'#8da4ac');
    rect(g,x-4,y-10+bob,9,4,'#253c4a');rect(g,x-2,y-9+bob,2,1,'#87fff4');rect(g,x+2,y-9+bob,2,1,'#87fff4');
    rect(g,x-2,y-3+bob,5,2,'#e8a45d');rect(g,x-5,y+1,3,3,'#2e4659');rect(g,x+3,y+1,3,3,'#2e4659');
    line(g,x+5,y-3+bob,x+10,y-7-Math.sin(t*8)*2,'#8da4ac',2);rect(g,x+9,y-10,3,3,'#e7c777');
  }
  function rocket(g,x,y,t,flame) {
    if(flame>0){
      for(let i=5;i>=0;i--)oval(g,x+Math.sin(t*21+i)*3,y+36+i*4,4+i*.8,4+i*.9,['#fff3b4','#ffc65b','#f78d39','#d65d30','#ac4130','#6d3540'][i]);
      poly(g,[[x-5,y+31],[x+5,y+31],[x+Math.sin(t*24)*2,y+48+Math.sin(t*19)*5]],'#ffe5a0');
      poly(g,[[x-2,y+31],[x+2,y+31],[x,y+42]],'#fffbe3');
    }
    rect(g,x-7,y+5,14,25,'#bac9d5');rect(g,x-5,y+1,10,29,'#f6eee4');rect(g,x-4,y+1,3,27,'#ffffff');
    poly(g,[[x-5,y+2],[x,y-5],[x+5,y+2]],'#e99660');rect(g,x-2,y-2,2,4,'#ffd2a1');
    oval(g,x,y+11,4,4,'#536e85');oval(g,x,y+10,3,3,'#458fba');rect(g,x-1,y+8,2,1,'#baf3ed');
    rect(g,x-5,y+22,10,3,'#db8954');poly(g,[[x-6,y+21],[x-12,y+32],[x-6,y+30]],'#c4714c');poly(g,[[x+6,y+21],[x+12,y+32],[x+6,y+30]],'#c4714c');
    rect(g,x-5,y+30,10,3,'#344d5f');rect(g,x-3,y+32,6,2,'#79929d');
  }
  function spaceSkyState(t){
    const meteors=[],cycle=Math.floor((t-1.6)/6.4);
    for(let i=Math.max(0,cycle-1);i<=cycle;i++){
      const start=1.6+i*6.4+(i===0?0:rnd(i+1800)*.8),life=1.15+rnd(i+1810)*.25,age=t-start;
      if(age<0||age>life)continue;
      const u=age/life,sx=[282,168,316,146][i%4],sy=[-2,0,3,-3][i%4];
      const dx=77+rnd(i+1850)*18,dy=25+rnd(i+1870)*8;
      meteors.push({id:i,x:sx-dx*u,y:sy+dy*u,dx,dy,tail:Math.min(28,Math.hypot(dx,dy)*u),alpha:clamp(age/.12)*smooth((life-age)/.22)});
    }
    const orbit=(t*5.4+145)%(W+48);
    return {meteors,satellite:{x:orbit-24,y:26+Math.sin(t*.12+1)*2}};
  }
  function spaceSky(g,t){
    g.save();g.beginPath();g.rect(0,0,W,52);g.clip();
    const drift=Math.sin(t*.045)*5;
    const mist=g.createRadialGradient(143+drift,8,2,143+drift,8,85);
    mist.addColorStop(0,'rgba(83,129,163,.22)');mist.addColorStop(.55,'rgba(58,104,148,.10)');mist.addColorStop(1,'rgba(30,60,91,0)');
    g.fillStyle=mist;g.fillRect(45,0,195,52);
    const haze=g.createRadialGradient(267-drift,25,1,267-drift,25,69);
    haze.addColorStop(0,'rgba(130,107,155,.14)');haze.addColorStop(1,'rgba(72,74,130,0)');
    g.fillStyle=haze;g.fillRect(194,0,150,52);
    for(let i=0;i<67;i++){
      g.globalAlpha=.25+.55*(.5+.5*Math.sin(t*.65+rnd(i)*15));
      rect(g,rnd(i+3)*W,rnd(i+310)*57,1+(i%15===0),1,i%7===0?'#e5a179':'#c1e0df');
    }
    // A few larger stars breathe slowly, with quiet constellations far behind the work.
    g.globalAlpha=.17;line(g,104,7,126,16,'#89a9bd');line(g,126,16,151,11,'#89a9bd');line(g,151,11,166,22,'#89a9bd');
    for(let i=0;i<6;i++){
      const x=[31,104,151,245,290,337][i],y=[13,7,11,5,16,31][i];
      const a=.22+.45*(.5+.5*Math.sin(t*1.05+i*2.3));
      g.globalAlpha=a*.48;rect(g,x-2,y,5,1,'#96c9d4');rect(g,x,y-2,1,5,'#96c9d4');
      g.globalAlpha=a;rect(g,x,y,1,1,'#e0f5e9');
    }
    const sky=spaceSkyState(t);
    for(const m of sky.meteors){
      const length=Math.hypot(m.dx,m.dy),vx=m.dx/length,vy=m.dy/length;
      for(let j=Math.ceil(m.tail);j>0;j--){
        const u=1-j/Math.max(1,m.tail);g.globalAlpha=m.alpha*u*u*.75;
        rect(g,m.x+vx*j,m.y-vy*j,1+(j<6?1:0),1,j<6?'#d5f6e5':j<15?'#9cd5e3':'#608eaf');
      }
      g.globalAlpha=m.alpha*.3;rect(g,m.x-1,m.y-1,4,3,'#a6e6e0');
      g.globalAlpha=m.alpha;rect(g,m.x,m.y,2,1,'#fff1cb');rect(g,m.x,m.y-1,1,3,'#f0ffe9');
    }
    const sat=sky.satellite;g.globalAlpha=.85;
    g.save();g.translate(Math.round(sat.x),Math.round(sat.y));g.rotate(Math.sin(t*.16)*.09);
    line(g,-9,0,10,0,'#8cabb7');
    for(const side of [-1,1]){
      const x=side<0?-12:5;rect(g,x,-3,8,6,'#345876');rect(g,x+1,-2,6,4,'#658fa7');
      line(g,x+3,-2,x+3,1,'#a0b8bd');line(g,x+6,-2,x+6,1,'#a0b8bd');line(g,x+1,0,x+6,0,'#3f657e');
    }
    rect(g,-3,-3,7,6,'#bcc9c8');rect(g,-2,-2,4,2,'#e8e7ce');rect(g,1,1,2,2,'#d4a469');
    line(g,0,-3,1,-7,'#a7bcc4');rect(g,0,-8,3,1,'#d9ded1');g.restore();
    g.restore();
  }
  function space(g,p,t,done,burst,e) {
    const s=e&&e.story,phase=s?s.phase:'work',incident=phase==='incident',stuck=phase==='stuck',resolving=phase==='resolve';
    const a=s?s.age:0,n=s?s.nudges:0,repair=stuck||resolving;
    const crew=e&&e.spaceCrew||spaceCrewSnapshot(p,t,done);
    const workerX=crew.couriers[0].x;
    rect(g,0,0,W,H,gradient(g,'#10243b','#1c455b'));
    spaceSky(g,t);
    oval(g,70,17,20,20,'#173e57');oval(g,68,15,17,18,'#326479');oval(g,65,12,12,15,'#65a6a5');
    rect(g,57,4,9,4,'#a0c9b6');rect(g,68,12,8,5,'#afcfb4');rect(g,60,23,10,3,'#8dc0b1');
    oval(g,321,17,7,7,'#b3967b');oval(g,319,15,5,5,'#d1bc91');line(g,308,19,331,13,'#847c7c',1);
    for(let i=0;i<8;i++){const xx=103+i*12;rect(g,xx,39-rnd(i+44)*12,9,24,'#213d50');rect(g,xx+2,42-rnd(i+44)*12,2,2,'#527887');}
    rect(g,0,66,W,22,'#172c3a');rect(g,0,66,W,2,'#58717a');rect(g,0,69,W,1,'#0b1e2a');
    for(let i=0;i<24;i++){rect(g,i*17,76,15,1,'#2c4654');rect(g,i*17+13,70,1,14,'#223d4b');rect(g,i*17+2,82,2,1,'#4d6065');}
    rect(g,17,61,184,5,'#243e4b');rect(g,20,62,177,1,'#90a3a4');
    line(g,16,56,206,56,'#122733',4);line(g,16,57,206,57,'#6c8790',1);
    for(let i=0;i<12;i++){
      const x=26+i*14, fill=clamp(p*12-i);
      rect(g,x-2,34,13,28,'#0a202c');rect(g,x-1,35,11,26,'#667b80');rect(g,x,36,9,23,'#213b4a');
      rect(g,x-1,35,1,25,'#b8c6bb');
      const fh=Math.round(21*fill);rect(g,x+1,58-fh,7,fh,'#66d4c3');rect(g,x+1,58-fh,2,fh,'#b5f2d4');
      rect(g,x+1,34,7,2,'#b8c6bb');rect(g,x+1,60,7,2,fill>.98?'#e5b668':'#334958');
      if(fill>0&&fill<1)rect(g,x+1,58-fh,7,1,'#f0ffdc');
    }
    rect(g,19,73,183,2,'#314853');rect(g,19,73,183*p,1,'#73d5cb');
    parcel(g,22,67,10,9);parcel(g,25,59,8,8);rect(g,21,76,16,2,'#a5a98c');
    rect(g,205,69,27,3,'#465967');rect(g,207,71,4,3,'#0a1b28');rect(g,225,71,4,3,'#0a1b28');
    const detach=smooth((p-.91)/.09);
    rect(g,299,19,4,48,'#405d73');rect(g,306,19,3,48,'#405d73');
    for(let i=0;i<7;i++){line(g,300,22+i*6,308,27+i*6,'#728a94');line(g,308,22+i*6,301,27+i*6,'#263c51');}
    rect(g,282+detach*12,27,21-detach*12,3,'#a0a5a1');rect(g,282+detach*12,49,20-detach*12,3,'#6c8590');
    rect(g,247,68,47,4,'#6d797d');rect(g,250,68,40,1,'#bcc7b9');
    for(let i=0;i<6;i++)rect(g,250+i*7,71,4,2,i%2?'#b98448':'#1e3544');
    let rocketY=32;
    if(done>0){const launch=Math.max(0,done-.75);rocketY-=launch*launch*21;for(let i=0;i<12;i++){const a=(done*.52+rnd(i+43))%1;oval(g,270+Math.sin(i*3)*a*45,69-a*5,3+a*8,2+a*4,['#9aacae','#667c86','#d4d6c5'][i%3]);}}
    rocket(g,270,rocketY,t,done>.75?1:0);
    hotspot(e,'rocket',270,rocketY+34,26,40);
    actor(g,e,'astronaut-pilot',320,65,()=>astronaut(g,0,0,0,-1,false,done>0||burst>0,{walking:false,kit:2}),{h:23});
    if(incident&&s.event===0){
      const cx=mix(73,158,smooth(a/2.8)),cy=a<1.2?48-Math.sin(a/1.2*Math.PI)*25:62-Math.abs(Math.sin((a-1.2)*7))*Math.exp(-(a-1.2)*2)*8;
      g.save();g.translate(cx,cy);g.rotate(Math.min(a*3,Math.PI*.5));parcel(g,-6,-6,12,12);g.restore();
      if(a<1.8)bubble(g,workerX,34);line(g,62,18,cx,cy-8,'#8ea8aa');rect(g,58,15,10,4,'#d9af73');
    }
    if(incident&&s.event===1){
      for(let i=0;i<11;i++){const u=(a*1.5+i*.11)%1;oval(g,195+u*30,51-u*26,1+u*3,1+u*3,['#beddd7','#76afbc','#e5eee0'][i%3]);}
      line(g,194,54,201,58,'#f7b66f',2);bubble(g,workerX,33);
      if(a>1.5)sparks(g,198,56,a,['#fff1ac','#e9ad64'],10,8);
    }
    line(g,201,61,248,61,'#152c37',3);line(g,201,60,248,60,'#7cb6b3');
    if(repair){
      const connected=resolving&&a>1.2;
      rect(g,248,57,8,6,connected?'#8adeb9':'#dd9761');rect(g,249,58,5,2,connected?'#e5ffe1':'#ffdba0');
      if(!connected){line(g,246,60,243,63,'#e2a56e',2);if(Math.sin(t*7)>0)rect(g,253,48,3,3,'#ffbe77');arrow(g,252,45,t);}
      if(stuck){bubble(g,crew.engineer.x,35,n?'!':'?');bubble(g,320,35,'?');}
      if(resolving&&a<1.8)sparks(g,251,56,t,['#ffffce','#ffd882','#c0ffe3'],12,13);
    }
    if(done>0&&done<3.2)confetti(g,done,['#9ee9d4','#f3c987','#d9f3ea']);
    if(done>2){rect(g,322,43,1,22,'#b3cad0');poly(g,[[323,43],[337,46],[323,50]],'#68d2bc');}
    const mechanic=crew.engineer;
    actor(g,e,'astronaut-engineer',mechanic.x,mechanic.y,()=>astronaut(g,0,0,mechanic.gait,mechanic.dir,false,done>0||repair&&n>0,{walking:mechanic.walking,kit:1}),{h:23});
    actor(g,e,'repair-robot',crew.robot.x,crew.robot.y,()=>robot(g,0,0,t,p<1),{h:18,w:24,hop:12});
    for(const w of [...crew.couriers].sort((a,b)=>a.y-b.y)){
      const carrying=w.carrying,unload=w.phase==='unload'?clamp(w.timer/.72):0;
      actor(g,e,w.id,w.x,w.y,jumped=>astronaut(g,0,0,w.gait,w.dir,carrying&&!jumped,done>0&&!carrying,{walking:w.walking,unload,kit:w.kit}),{carrying,kind:'space',h:23});
      if(unload>0){const x=w.x+9;line(g,x,72,x,69,'#b5f2d4');if(unload>.3)rect(g,x-2,72,4,1,'#e5e9a7');}
    }
    sign(g,p,205,7,'space');
    if(burst>0)sparks(g,216,48,t,['#edc57f','#aeffe3','#77d6ed'],10,16);
  }

  /* ---------------- Forest: seeds become a living garden ---------------- */
  const forestFrontX=p=>40+290*clamp(p);
  const FOREST_TREES=[
    ...Array.from({length:22},(_,i)=>({x:12+i*15.5,base:62,h:34+rnd(i+702)*20,layer:0,seed:700+i})),
    ...Array.from({length:18},(_,i)=>({x:17+i*18.3,base:67,h:34+rnd(i+811)*17,layer:1,seed:810+i})),
    ...Array.from({length:8},(_,i)=>({x:30+i*42,base:70,h:24+rnd(i+901)*12,layer:2,seed:900+i}))
  ];
  function forestGrowth(front,x,span=19){return smooth((front-x+5)/span)*smooth((front-40)/12);}
  function createForestGrove(){
    const residents=[
      ['seed-rabbit','rabbit',24,77,.055,19,26],
      ['meadow-rabbit','rabbit',75,79,.17,13,28],
      ['forest-squirrel','squirrel',112,74,.30,16,27],
      ['forest-fox','fox',160,79,.47,14,31],
      ['forest-deer','deer',209,76,.65,12,24],
      ['forest-robin','bird',61,32,.12,13,25],
      ['forest-bluebird','bird',140,28,.39,15,31],
      ...Array.from({length:5},(_,i)=>['butterfly-'+i,'butterfly',49+i*51,29+i%3*5,.11+i*.17,10+i%3,23])
    ].map(([id,type,x,y,at,speed,span],i)=>({id,type,x,y,homeX:x,homeY:y,targetX:x,targetY:y,at,speed,span,dir:1,
      gait:i*.7,walking:false,visibility:0,timer:.6+rnd(i+51)*1.6,route:0,bob:0,seed:1000+i*31}));
    return {front:40,waterX:40,time:0,gardener:{x:18,y:70,dir:1,gait:0,walking:false},residents};
  }
  function advanceForestGrove(grove,story,dt,speed=1){
    const stepDt=dt*speed;grove.time+=stepDt;
    const target=forestFrontX(story.p),delta=target-grove.front;
    const frontStep=Math.min(Math.abs(delta),30*stepDt,Math.abs(delta)*(1-Math.exp(-13*stepDt)));
    grove.front+=Math.sign(delta)*frontStep;
    walkTo(grove.gardener,grove.front-22,70,32,stepDt);grove.gardener.dir=1;
    grove.waterX=grove.gardener.x+22;
    for(const b of grove.residents){
      const active=story.p>=b.at;
      b.visibility+=((active?1:0)-b.visibility)*(1-Math.exp(-3.5*stepDt));
      b.walking=false;if(!active)continue;
      const incident=story.phase==='incident'&&story.event===1;
      if(b.id==='seed-rabbit'){
        walkTo(b,Math.max(26,grove.front-(incident?-3:39)),77,incident?26:b.speed,stepDt);
      }else{
        b.timer-=stepDt;
        if(b.timer<=0){
          b.route++;
          b.targetX=clamp(b.homeX+(rnd(b.seed+b.route*17)-.5)*b.span*2,20,Math.max(21,grove.front-12));
          const flying=b.type==='bird'||b.type==='butterfly';
          b.targetY=flying?clamp(b.homeY+(rnd(b.seed+b.route*29)-.5)*16,22,46):b.homeY;
          b.timer=2.2+rnd(b.seed+b.route*41)*3.7;
        }
        walkTo(b,b.targetX,b.targetY,b.speed,stepDt);
      }
      const hop=b.walking&&b.type==='rabbit'?Math.max(0,Math.sin(b.gait*13))*2.5:0;
      b.bob+=(hop-b.bob)*(1-Math.exp(-15*stepDt));
    }
    return grove;
  }
  function forestGroveSnapshot(p,t,done){
    const grove=createForestGrove(),s={p,phase:done>0?'complete':'work',event:-1,nudges:0};
    for(let elapsed=0;elapsed<Math.min(28,t);elapsed+=1/60)advanceForestGrove(grove,s,1/60);
    return grove;
  }
  function pine(g,x,base,height,growth,palette){
    const a=smooth(growth);if(a<.015)return;const h=height*a;
    rect(g,x-1,base-h*.65,2,h*.65,'#6e6a45');
    for(let i=2;i>=0;i--){const top=base-h+i*h*.19,w=h*(.12+i*.065);poly(g,[[x,top],[x-w,top+h*.52],[x+w,top+h*.52]],palette[i]);line(g,x,top+2,x-w*.65,top+h*.39,palette[3]);}
  }
  function fern(g,x,base,size,growth,t,seed){
    const a=smooth(growth),h=size*a;if(h<.3)return;const sway=Math.sin(t+seed)*.5;
    for(let j=-1;j<=1;j++){
      const dx=j*h*.65+sway,top=base-h*(j===0?1:.72);
      line(g,x,base,x+dx,top,'#507e47');
      for(let k=1;k<4;k++){const u=k/4,xx=x+dx*u,yy=mix(base,top,u),w=(1-u)*h*.3;line(g,xx,yy,xx-w,yy-1,'#93b85c');line(g,xx,yy,xx+w,yy-2,'#b7c878');}
    }
  }
  function blossom(g,x,y,amount,color,small=false){
    if(amount<.02)return;g.save();g.globalAlpha*=smooth(amount);
    if(small){rect(g,x-1,y,3,1,color);rect(g,x,y-1,1,3,color);}
    else{rect(g,x-2,y-1,5,3,color);rect(g,x-1,y-2,3,5,color);}
    rect(g,x,y,1,1,'#e6b65f');g.restore();
  }
  function crownBlossoms(g,q,growth,bloom){
    if(bloom<=0||growth<.25)return;
    const h=q.h*smooth(growth),r=h*.26,count=q.layer===0?4:q.layer===1?7:5;
    const colors=(cfgOf('forest').palette&&cfgOf('forest').palette.blossom)||['#fae3d9','#f3bcaf','#f4d98b','#e9c8d8','#fff0ce'];
    for(let i=0;i<count;i++){
      const seed=q.seed+i*59,amount=clamp((bloom-rnd(seed+89)*.25)/.75);
      const x=q.x+(rnd(seed+33)-.5)*(q.layer===0?h*.25:r*1.7);
      const y=q.layer===0?q.base-h+h*(.23+rnd(seed+57)*.4):q.base-h+r*.45+2+(rnd(seed+57)-.5)*r*1.2;
      blossom(g,x,y,amount,colors[(q.seed+i)%colors.length],q.layer===0);
    }
  }
  function tree(g,x,base,height,growth,seed,colors) {
    growth=smooth(growth);if(growth<.02)return;
    const h=height*growth,r=Math.max(1,height*.26*growth),cy=base-h+r*.45;
    rect(g,x-2,base-h*.62,4,h*.62,'#795e3e');rect(g,x-1,base-h*.6,1,h*.59,'#a18452');
    line(g,x,base-h*.35,x-r*.65,cy+3,'#795e3e',2);line(g,x,base-h*.44,x+r*.75,cy+4,'#795e3e',2);
    oval(g,x,cy+3,r*1.35,r*.84,colors[0]);oval(g,x-r*.7,cy,r*.8,r*.82,colors[1]);oval(g,x+r*.57,cy-r*.2,r*.95,r*.96,colors[1]);oval(g,x-r*.12,cy-r*.45,r,r*.82,colors[2]);
    for(let i=0;i<19;i++){const xx=x+(rnd(seed+i)-.5)*r*2, yy=cy+(rnd(seed+i+25)-.5)*r*1.2;rect(g,xx,yy,1+i%2,1,i%3?colors[2]:colors[3]);}
  }
  function flower(g,x,base,h,a,color,seed,t) {
    a=smooth(a);if(a<.015)return;
    const sway=Math.sin(t*1.4+seed)*1.2*a,top=base-h*a;
    line(g,x,base,x+sway,top,'#54824a');rect(g,x-3,base-h*a*.45,3,1,'#7d9f52');rect(g,x+1,base-h*a*.66,3,1,'#96ad5d');
    if(a>.65){const y=top,x0=x+sway;rect(g,x0-2,y,5,3,color);rect(g,x0-1,y-1,3,5,color);rect(g,x0,y+1,1,1,'#ffe9a6');}
  }
  function elf(g,x,y,t,watering,cheer,pose={}) {
    g.save();g.translate(Math.round(x),Math.round(y));g.scale(pose.dir||1,1);
    const step=pose.walking?Math.sin(t*9):0,bob=Math.abs(step)>.7?-1:0;g.translate(0,bob);
    rect(g,-3,-12,7,6,'#efc995');rect(g,2,-10,1,1,'#40503b');rect(g,-5,-13,12,2,'#426b48');
    poly(g,[[-3,-13],[2,-21],[6,-13]],'#7fa455');rect(g,1,-18,2,2,'#e7d991');
    rect(g,-3,-6,7,8,'#4a7852');rect(g,-2,-5,2,5,'#b8cc89');rect(g,-4+(step>0?-1:0),2,4,2,'#786247');rect(g,2+(step<0?1:0),2,4,2,'#786247');
    if(watering){
      line(g,4,-4,9,-2,'#efc995',2);rect(g,8,-3,7,5,'#6a9fa7');rect(g,9,-4,3,2,'#d0dfc6');line(g,14,-2,19,-5,'#638e9c',2);
      const waterTime=pose.waterTime===undefined?t:pose.waterTime;
      for(let i=0;i<8;i++){const u=(waterTime*1.9+i*.127)%1;rect(g,19+u*3,-5+u*u*10,1,2,i%2?'#a7dfe0':'#ddf4db');}
    }else if(cheer){line(g,4,-5,8,-12,'#efc995',2);}else{line(g,4,-5,6,-1,'#efc995',2);}
    g.restore();
  }
  function rabbit(g,x,y,t,jump) {
    const hop=jump?Math.max(0,Math.sin(t*4))*5:0;y-=hop;
    oval(g,x,y-3,6,4,'#f4e8ce');oval(g,x+4,y-6,4,4,'#fff3d8');rect(g,x+3,y-14,2,7,'#e8d5ba');rect(g,x+6,y-13,2,6,'#fff4dc');rect(g,x+4,y-12,1,4,'#d7b5a3');rect(g,x+6,y-7,1,1,'#625a47');rect(g,x+8,y-5,1,1,'#c2978e');rect(g,x-5,y,4,1,'#d0c7a4');rect(g,x+3,y,4,1,'#d0c7a4');
  }
  function butterfly(g,x,y,t,color) { const flap=Math.abs(Math.sin(t*7));rect(g,x,y-1,1,4,'#675d48');oval(g,x-2-flap,y,1+flap,2,color);oval(g,x+2+flap,y,1+flap,2,color); }
  function woodlandAnimal(g,b,t){
    g.save();g.scale(b.dir,1);const step=b.walking?Math.sin(b.gait*10):0;
    if(b.type==='rabbit')rabbit(g,0,0,t,false);
    if(b.type==='squirrel'){
      oval(g,-6,-8,5,7,'#a36a3f');oval(g,-7,-9,3,4,'#d69b60');oval(g,-6,-9,1,2,'#e6ba7b');
      oval(g,0,-5,4,6,'#b77e4a');oval(g,1,-4,2,4,'#f1d8a3');oval(g,3,-11,4,3,'#ca9256');
      rect(g,1,-16,2,4,'#b98049');rect(g,4,-13,1,1,'#443f32');rect(g,6,-11,2,1,'#5c4434');rect(g,-2+step,0,4,1,'#835c3a');
    }
    if(b.type==='fox'){
      poly(g,[[-4,-6],[-15,-11],[-12,-3],[-3,-1]],'#c27c45');poly(g,[[-15,-11],[-10,-9],[-12,-3]],'#f2dfb4');
      oval(g,0,-5,7,4,'#c9874c');oval(g,6,-9,4,4,'#d99557');poly(g,[[3,-11],[3,-16],[7,-12]],'#b66d40');
      poly(g,[[7,-8],[13,-6],[7,-4]],'#f2dfb4');rect(g,12,-7,1,1,'#494334');rect(g,7,-10,1,1,'#494334');
      rect(g,-5+(step>0?1:0),-2,2,4,'#79563d');rect(g,4+(step<0?1:0),-2,2,4,'#79563d');rect(g,-3,-3,6,1,'#edcca0');
    }
    if(b.type==='deer'){
      oval(g,-1,-10,8,4,'#b99562');rect(g,4,-20,4,11,'#c1a06c');oval(g,8,-21,5,3,'#cfb17c');rect(g,11,-21,1,1,'#514c37');
      poly(g,[[4,-23],[2,-28],[6,-25]],'#b89561');poly(g,[[8,-24],[12,-28],[11,-23]],'#c4a673');rect(g,12,-19,2,1,'#514c37');
      for(let i=0;i<3;i++){rect(g,-5+i*4,-12,1,1,'#f3deab');rect(g,-4+i*4,-10,1,1,'#ead19f');}
      rect(g,-6+(step>0?1:0),-8,2,9,'#9b7c54');rect(g,-1,-8,2,9,'#bea171');rect(g,4+(step<0?1:0),-8,2,9,'#92724d');line(g,-8,-11,-11,-14,'#eddbb4',2);
    }
    if(b.type==='bird'){
      const blue=b.id==='forest-bluebird',body=blue?'#6c99ae':'#aa8a59',breast=blue?'#d3e1ce':'#dca173';
      poly(g,[[-3,-3],[-8,-5],[-6,-1]],body);oval(g,0,-3,4,3,body);oval(g,3,-6,3,3,body);rect(g,4,-7,1,1,'#424d3b');poly(g,[[6,-6],[9,-5],[6,-4]],'#dfba78');
      oval(g,1,-2,3,2,breast);poly(g,[[-1,-3],[-6,-5-Math.sin(t*11+b.seed)*4],[2,-3]],blue?'#8ab3be':'#b5a777');
    }
    if(b.type==='butterfly')butterfly(g,0,0,t+b.seed,['#e4b28e','#e3c26f','#a7b8d3','#e7c5b5','#d2d197'][Number(b.id.slice(-1))]);
    g.restore();
  }
  function forest(g,p,t,done,burst,e) {
    const s=e&&e.story,phase=s?s.phase:'work',incident=phase==='incident',stuck=phase==='stuck',resolving=phase==='resolve';
    const a=s?s.age:0,n=s?s.nudges:0,final=stuck||resolving,finished=phase==='complete'||p>=1||done>0;
    const pal=cfgOf('forest').palette;
    const grove=e&&e.forestGrove||forestGroveSnapshot(p,t,done),front=grove.front;
    const fullBloom=finished?1:resolving?smooth(a/2):0;
    rect(g,0,0,W,H,gradient(g,'#b9d8c7','#e7edcc'));
    oval(g,72,14,12,12,'#fff0b7');oval(g,71,13,9,9,'#fff7d2');
    for(let i=0;i<5;i++){const x=((i*85+t*.7)%440)-45;oval(g,x,14+i%2*8,17,3,'#e8edcd');oval(g,x+9,11+i%2*8,9,4,'#edf1d5');}
    poly(g,[[0,50],[0,33],[38,24],[81,39],[119,21],[168,42],[213,29],[270,43],[314,25],[352,37],[352,65]],'#a3bfa2');
    poly(g,[[0,52],[28,40],[78,48],[112,36],[164,50],[208,40],[253,50],[299,35],[352,51],[352,70],[0,70]],'#95b293');
    for(let i=0;i<17;i++){const x=i*24-14;poly(g,[[x,57],[x+7,40-rnd(i+8)*10],[x+14,57]],'#8da98c');}
    rect(g,0,65,W,23,'#b3b883');rect(g,0,68,W,4,'#96a16a');rect(g,0,73,W,15,'#a58b61');rect(g,0,73,W,2,'#d0b883');
    for(let i=0;i<75;i++)rect(g,rnd(i+85)*W,76+rnd(i+10)*13,i%5===0?2:1,1,i%3?'#b69c6e':'#8e7c55');
    const established=smooth((front-40)/12);
    g.save();g.globalAlpha=established;
    poly(g,[[0,65],[front-3,65],[front+2,71],[front-2,74],[0,74]],'#718d51');
    poly(g,[[0,80],[front-3,80],[front+1,88],[0,88]],'#71844b');
    rect(g,0,75,front,1,'#c7b982');rect(g,0,80,front,1,'#9e9e65');g.restore();
    for(const q of FOREST_TREES){
      const growth=forestGrowth(front,q.x,q.layer===0?22:19);if(growth<.015)continue;
      if(q.layer===0)pine(g,q.x,q.base,q.h,growth,pal.pine);
      else tree(g,q.x,q.base,q.h,growth,q.seed,q.layer===1?pal.tree:['#487847','#709753','#9fb768','#c5d38b']);
      if(q.layer===1&&q.seed%4===0&&growth>.8){const vx=q.x+7,vy=q.base-q.h*.64;for(let k=0;k<8;k++){rect(g,vx+Math.sin(k*.7)*2,vy+k*2,1,2,k%2?'#a4bc6e':'#648b51');}}
      crownBlossoms(g,q,growth,fullBloom);
    }
    for(let i=0;i<34;i++){
      const x=10+i*10,growth=forestGrowth(front,x,14);if(growth<.015)continue;
      const r=(4+rnd(i+30)*3)*growth,y=69;
      oval(g,x,y-2,r,3*growth,'#50794a');oval(g,x-2,y-4,r*.7,3*growth,'#70944f');oval(g,x+2,y-4,r*.8,3*growth,'#8da95c');
      if(i%3===0&&growth>.8){rect(g,x-2,y-5,1,1,'#cf9c7b');rect(g,x+2,y-4,1,1,'#d7b17d');}
      if(fullBloom>0){blossom(g,x-3,y-5,fullBloom,['#f5c6b6','#fff0c5','#e7c6d8'][i%3],true);blossom(g,x+3,y-4,fullBloom,['#fff0c5','#f5c6b6','#ead497'][i%3],true);}
    }
    for(let i=0;i<38;i++){
      const x=12+i*8.7,growth=forestGrowth(front,x,15),color=['#e2c18e','#d7b8a5','#c4c5a6','#e6d798','#c7b7cf'][i%5];
      flower(g,x,72,5+rnd(i+301)*8,growth,color,i,t);if(i%2===0)flower(g,x+3,72,5+rnd(i+311)*5,growth,color,i+9,t);
      if(i%3===0)fern(g,x+2,72,5+rnd(i+111)*4,growth,t,i);
    }
    for(let i=0;i<23;i++){
      const x=18+i*14.2,a=forestGrowth(front,x,13);if(a<.1)continue;
      const h=(3+rnd(i+221)*3)*a;rect(g,x,74-h,1,h,'#e7d5ab');oval(g,x,74-h,3*a,1.5*a,i%3?'#c6976b':'#b67d66');if(a>.8)rect(g,x-1,73-h,1,1,'#f0d9b1');
    }
    for(let i=0;i<105;i++){
      const x=3+i*3.3,a=forestGrowth(front,x,12);if(a<.1)continue;
      const base=i%2?72:83;line(g,x,base,x-2,base-(2+rnd(i)*3)*a,i%3?'#739b50':'#a4b764');line(g,x,base,x+2,base-3*a,'#8fa956');
    }
    if(fullBloom>0)for(let i=0;i<72;i++){
      const x=9+i*4.7,amount=clamp((fullBloom-rnd(i+1350)*.18)/.82)*forestGrowth(front,x,12);
      const base=i%3===0?71:86,h=3+rnd(i+1400)*4;
      if(amount>.02){line(g,x,base,x,base-h,'#76974c');blossom(g,x,base-h,amount,['#f7cebb','#fff0c9','#e5c4da','#eed48b'][i%4],i%3===0);}
    }
    // The can's last drop, the growing edge and the walking target share one coordinate.
    const gardener=grove.gardener,watering=!finished&&!stuck;
    actor(g,e,'gardener',gardener.x,gardener.y,jumped=>elf(g,0,0,gardener.gait,watering&&!jumped,finished||stuck&&n>0,{walking:gardener.walking,waterTime:grove.time,dir:1}),{h:29,w:27,kind:'forest',hop:14});
    if(watering){oval(g,grove.waterX,76,3,1,'#bfd8a6');for(let i=0;i<3;i++){const u=(grove.time*2+i*.35)%1;rect(g,grove.waterX+(i-1)*2,75-u*3,1,1,'#d8edbf');}}
    for(const b of [...grove.residents].sort((a,b)=>a.y-b.y)){
      if(b.visibility<.02)continue;
      const h=b.type==='deer'?30:b.type==='bird'||b.type==='butterfly'?10:20,w=b.type==='deer'||b.type==='fox'?29:b.type==='butterfly'?13:23;
      g.save();g.globalAlpha=b.visibility;
      actor(g,e,b.id,b.x,b.y-b.bob,()=>woodlandAnimal(g,b,grove.time),{h,w,hop:b.type==='bird'||b.type==='butterfly'?8:12});g.restore();
      if(incident&&s.event===1&&b.id==='seed-rabbit'){oval(g,b.x+b.dir*6,b.y-8,2,2,'#c8a16b');}
    }
    if(incident&&s.event===0){
      for(let i=0;i<20;i++){const u=(a*.75+i*.07)%1,x=u*W,y=22+rnd(i)*36+Math.sin(u*8+i)*8;line(g,x,y,x+5,y-1,'#a4b078');oval(g,x+8,y-2,2,1,['#d1b475','#89a66a','#ecdc9d'][i%3]);}bubble(g,gardener.x,grove.gardener.y-28);
    }
    if(incident&&s.event===1)bubble(g,gardener.x,gardener.y-28);
    if(final||finished){
      const bloom=finished?1:resolving?smooth(a/2):0,x=330;
      line(g,x,74,x,62-20*bloom,'#64824b',2);line(g,x,63-18*bloom,x+6,66-19*bloom,'#64824b',2);
      oval(g,x+6,67-19*bloom,4,2,bloom>.2?'#a4ba6c':'#b2a26b');oval(g,x-3,67-17*bloom,4,2,bloom>.2?'#83a65e':'#a79c65');
      if(bloom>.1){for(let i=0;i<6;i++)oval(g,x+Math.cos(i/6*TAU)*5*bloom,42+Math.sin(i/6*TAU)*5*bloom,3*bloom,3*bloom,'#eaba9e');oval(g,x,42,2*bloom,2*bloom,'#ffe6a4');}
      if(stuck){arrow(g,x,51,t);bubble(g,gardener.x,gardener.y-28,n?'!':'?');}
      if(final&&(n>0||resolving)){
        oval(g,322,20,19,4,'#e6eedc');oval(g,317,17,8,6,'#edf2e3');oval(g,329,17,9,5,'#d8e5d6');
        if(n>1||resolving)for(let i=0;i<14;i++){const u=(t*1.5+i*.17)%1;rect(g,313+rnd(i)*28,25+u*45,1,3,'#88bfc1');}
      }
      hotspot(e,'last-seed',x,76,25,34);
    }
    sign(g,p,207,8,'forest');
    if(done>0&&done<3.4)confetti(g,done,['#e9c991','#a8c585','#efd5b0']);
    if(burst>0)sparks(g,grove.waterX,62,t,['#efe4ad','#bfd69b','#d8ecb3'],12,13);
  }

  /* ---------------- Cats: an empty apartment becomes a home ---------------- */
  const CAT_PICKUP_X=29,CAT_OUT_Y=72,CAT_RETURN_Y=80;
  const catFrontX=p=>48+274*clamp(p),catDeliveryX=p=>catFrontX(p)-12;
  function createCatHouse(){
    const coat=(cfgOf('cats').palette&&cfgOf('cats').palette.coat)||['#d79256','#929e9c','#f4e4c8','#aa8170'];
    return {
      time:0,lid:0,boxPhase:0,parcels:[],
      couriers:coat.map((coat,i)=>({
        id:['ginger-mover','grey-helper','cream-mover','cocoa-mover'][i],coat,
        x:CAT_PICKUP_X+i*37,y:CAT_RETURN_Y,dir:-1,gait:i*.8,walking:false,
        phase:'return',timer:0,carrying:false,speed:25+i*1.5,dropX:0,dropProgress:0,deliveries:0,
        restX:[199,226,113,169][i],restY:i<2?58:76,restAge:0,jump:null
      })),
      assembler:{id:'tuxedo-assembler',x:184,y:75,dir:-1,gait:0,walking:false,coat:'#697879'},
      inspector:{id:'calico-inspector',x:303,y:39,dir:-1,gait:0,walking:false,coat:'#c7ab8a'},
      kitten:{id:'box-kitten',x:310,y:72,dir:-1,gait:0,walking:false,coat:'#e6dfc9',phase:'hidden',visibility:0,jump:null,restAge:0}
    };
  }
  function beginCatJump(w,x,y,duration=1){w.jump={x:w.x,y:w.y,targetX:x,targetY:y,age:0,duration};}
  function advanceCatJump(w,dt){
    const j=w.jump;if(!j)return false;j.age=Math.min(j.duration,j.age+dt);
    const u=j.age/j.duration;
    w.x=mix(j.x,j.targetX,u);w.y=mix(j.y,j.targetY,u)-Math.sin(u*Math.PI)*16;
    w.walking=false;w.gait+=dt;if(Math.abs(j.targetX-j.x)>.1)w.dir=j.targetX>j.x?1:-1;
    if(j.age>=j.duration){w.jump=null;return true;}return false;
  }
  function advanceCatHouse(house,story,dt,speed=1){
    const stepDt=dt*speed,incident=story.phase==='incident',complete=story.phase==='complete';
    const front=catDeliveryX(story.p);house.time+=stepDt;house.boxPhase+=stepDt*(3+story.nudges*3);
    const lidTarget=story.phase==='resolve'||complete?1:story.phase==='stuck'?story.nudges/4:0;
    house.lid+=(lidTarget-house.lid)*(1-Math.exp(-8*stepDt));
    for(const [i,w] of house.couriers.entries()){
      w.walking=false;const pace=w.speed*(incident?.62:1);
      if(complete&&!w.carrying&&w.phase!=='unload'&&!['rest','rest-floor','sleep','rest-jump'].includes(w.phase))w.phase='rest';
      if(w.phase==='return'){
        if(Math.abs(w.y-CAT_RETURN_Y)>.01)walkTo(w,w.x,CAT_RETURN_Y,pace,stepDt);
        else{
          const ahead=house.couriers.filter(o=>o!==w&&o.x<w.x&&(
            o.phase==='return'&&Math.abs(o.y-CAT_RETURN_Y)<1||o.phase==='load'||o.phase==='depart'&&o.y>76));
          const target=Math.max(CAT_PICKUP_X,...ahead.map(o=>o.x+18));
          if(walkTo(w,Math.min(w.x,target),CAT_RETURN_Y,pace,stepDt)&&target===CAT_PICKUP_X){w.phase='load';w.timer=0;w.dir=1;}
        }
      }else if(w.phase==='load'){
        w.timer+=stepDt;w.dir=1;
        const blocked=house.couriers.some(o=>o!==w&&(o.phase==='depart'||o.phase==='outbound'||o.phase==='unload')&&o.x<CAT_PICKUP_X+18);
        if(w.timer>.55+i*.08&&!blocked){w.carrying=true;w.phase='depart';w.timer=0;}
      }else if(w.phase==='depart'){
        if(walkTo(w,CAT_PICKUP_X,CAT_OUT_Y+i%2,pace,stepDt)){w.phase='outbound';w.dir=1;}
      }else if(w.phase==='outbound'){
        const ahead=house.couriers.filter(o=>o!==w&&o.x>w.x&&(o.phase==='outbound'||o.phase==='unload'));
        const target=Math.min(front,...ahead.map(o=>o.x-18));w.dir=1;
        if(walkTo(w,Math.max(w.x,target),CAT_OUT_Y+i%2,pace,stepDt)&&target===front){w.phase='unload';w.timer=0;w.dropX=w.x;w.dropProgress=story.p;}
      }else if(w.phase==='unload'){
        w.timer+=stepDt;w.dir=1;
        if(w.timer>.72){
          house.parcels.push({x:w.x+3,y:w.y-3,age:0,owner:w.id});
          w.carrying=false;w.deliveries++;w.phase=complete?'rest':'return';w.timer=0;w.dir=-1;
        }
      }else if(w.phase==='rest'){
        if(Math.abs(w.y-CAT_RETURN_Y)>.01)walkTo(w,w.x,CAT_RETURN_Y,pace,stepDt);
        else if(walkTo(w,w.restX,CAT_RETURN_Y,pace,stepDt)){
          if(w.restY<70){beginCatJump(w,w.restX,w.restY,.9);w.phase='rest-jump';}
          else w.phase='rest-floor';
        }
      }else if(w.phase==='rest-floor'){
        if(walkTo(w,w.restX,w.restY,pace,stepDt)){w.phase='sleep';w.restAge=0;}
      }else if(w.phase==='rest-jump'){
        if(advanceCatJump(w,stepDt)){w.phase='sleep';w.restAge=0;}
      }else if(w.phase==='sleep')w.restAge+=stepDt;
    }
    const helperTarget=complete?252:incident&&story.event===1?213:clamp(front-25,60,285);
    walkTo(house.assembler,helperTarget,75,25,stepDt);
    if(!house.assembler.walking)house.assembler.dir=1;
    const kitten=house.kitten,reveal=story.nudges>=2||story.phase==='resolve'||complete;
    kitten.visibility+=((reveal?1:0)-kitten.visibility)*(1-Math.exp(-6*stepDt));
    if(reveal&&kitten.phase==='hidden')kitten.phase='peek';
    if(kitten.phase==='peek'&&(story.phase==='resolve'&&story.age>.35||complete)){
      beginCatJump(kitten,277,39,1.6);kitten.phase='jump';
    }else if(kitten.phase==='jump'){
      if(advanceCatJump(kitten,stepDt)){kitten.phase='perch';kitten.restAge=0;}
    }else if(kitten.phase==='perch')kitten.restAge+=stepDt;
    house.parcels=house.parcels.filter(q=>(q.age+=stepDt)<4.2);
    return house;
  }
  function catHouseSnapshot(p,t,done){
    const house=createCatHouse(),s={p,phase:done>0?'complete':'work',age:done,event:-1,nudges:done>0?3:0};
    for(let elapsed=0;elapsed<Math.min(35,t);elapsed+=1/60)advanceCatHouse(house,s,1/60);
    return house;
  }
  function cat(g,x,y,t,dir=1,coat='#d79256',carrying=false,pose={}) {
    const step=pose.walking===false?0:Math.sin(t*9), bob=Math.abs(step)>.55?-1:0;
    g.save();g.translate(Math.round(x),Math.round(y+bob));g.scale(dir,1);
    line(g,-5,-4,-9,-7-Math.sin(t*2)*2,coat,2);line(g,-9,-7-Math.sin(t*2)*2,-10,-10-Math.sin(t*2)*2,coat,2);
    rect(g,-5,-8,10,7,coat);rect(g,-3,-11,10,7,coat);poly(g,[[-4,-10],[-4,-16],[0,-12]],coat);poly(g,[[3,-12],[7,-16],[7,-10]],coat);
    rect(g,-3,-13,1,2,'#d9a3a0');rect(g,5,-13,1,2,'#d9a3a0');rect(g,-1,-10,1,2,'#4e4946');rect(g,4,-10,1,2,'#4e4946');rect(g,2,-8,1,1,'#b36f70');rect(g,1,-6,3,1,'#f5dfbf');
    if(coat==='#d79256'){rect(g,-3,-6,2,1,'#b36e41');rect(g,-4,-3,2,1,'#b36e41');rect(g,0,-13,1,2,'#ad693d');}
    if(coat==='#697879'){rect(g,0,-7,3,6,'#eee6ce');rect(g,-2,-10,3,2,'#ede5cd');}
    if(coat==='#c7ab8a'){rect(g,-4,-7,3,3,'#8c8173');rect(g,3,-11,3,3,'#d19a6c');}
    rect(g,-4+(step>0?-1:0),-1,3,3,coat);rect(g,2+(step<0?1:0),-1,3,3,coat);rect(g,-5+(step>0?-1:0),1,4,1,'#795f51');rect(g,2+(step<0?1:0),1,4,1,'#795f51');
    if(carrying){const lower=smooth(pose.unload||0)*4;
      g.save();g.translate(9,-2+lower);g.rotate(pose.wobble||0);
      rect(g,-6,-5,12,9,'#bd8c58');rect(g,-5,-4,10,6,'#e4b77f');rect(g,-1,-5,2,8,'#f4d6a3');rect(g,2,-2,2,1,'#a77d53');g.restore();rect(g,3,-4+lower*.5,2,2,coat);}
    g.restore();
  }
  function sleepingCat(g,x,y,t,color) {
    const breath=Math.sin(t*1.6)*.55;oval(g,x,y-3,12,5+breath,color);oval(g,x+8,y-6,5,4,color);poly(g,[[x+4,y-8],[x+4,y-12],[x+8,y-9]],color);poly(g,[[x+9,y-9],[x+12,y-12],[x+13,y-7]],color);
    line(g,x+6,y-6,x+8,y-6,'#766052');line(g,x+10,y-6,x+12,y-6,'#766052');rect(g,x+10,y-4,1,1,'#bb8c83');
    line(g,x-10,y-1,x-13,y-4,color,2);line(g,x-13,y-4,x-9,y-7,color,2);
  }
  function furnitureRevealRows(p,start,end,height){
    const u=clamp((p-start)/(end-start));return u>=1?height:Math.floor((u*height+1e-7)/2)*2;
  }
  function layerFurniture(g,p,start,end,x,base,height,draw) {
    const rows=furnitureRevealRows(p,start,end,height);if(rows<=0)return;
    // Reveal fixed-size artwork in horizontal layers. No scaling or moving the anchor.
    g.save();g.translate(x,base);g.beginPath();g.rect(-110,-rows,220,rows+4);g.clip();draw();g.restore();
  }
  function parcel(g,x,y,w=11,h=10) {rect(g,x,y,w,h,'#aa7c51');rect(g,x+1,y+1,w-2,h-2,'#dcb17b');rect(g,x+w/2-1,y,2,h,'#eed3a2');rect(g,x+2,y+3,2,1,'#bd925f');}
  function cats(g,p,t,done,burst,e) {
    const s=e&&e.story,phase=s?s.phase:'work',incident=phase==='incident',stuck=phase==='stuck',resolving=phase==='resolve';
    const a=s?s.age:0,n=s?s.nudges:0,final=stuck||resolving,finished=phase==='complete'||p>=1||done>0;
    const house=e&&e.catHouse||catHouseSnapshot(p,t,done);
    rect(g,0,0,W,H,gradient(g,'#ead4bf','#f2dfc5'));
    rect(g,0,47,W,21,'#dcc7ac');rect(g,0,47,W,1,'#c5ae95');rect(g,0,64,W,4,'#ae9174');rect(g,0,65,W,1,'#f5e1bd');
    rect(g,0,68,W,20,'#bc916a');for(let i=0;i<5;i++){rect(g,0,68+i*5,W,1,'#9d775c');for(let j=0;j<12;j++)rect(g,j*34+(i%2)*17,69+i*5,1,4,'#a77f5d');}
    poly(g,[[267,40],[310,40],[351,76],[304,76]],'rgba(255,236,187,.26)');
    rect(g,16,17,26,50,'#b99c7c');rect(g,18,19,22,47,'#8eaeae');rect(g,20,20,18,45,'#aac4ba');rect(g,21,21,1,42,'#d2d9bc');rect(g,33,45,2,2,'#e7c383');rect(g,20,65,22,2,'#725f53');
    rect(g,267,12,47,30,'#a7896d');rect(g,269,14,43,26,'#bcd3cb');rect(g,271,15,39,22,gradient(g,'#b3d2d2','#d8e4cd',40));
    oval(g,300,21,5,5,'#f9ecc5');rect(g,273,31,35,6,'#aabda7');poly(g,[[273,32],[282,25],[289,31],[300,27],[308,32]],'#97b5aa');rect(g,289,14,2,26,'#f5e4c5');rect(g,269,26,42,2,'#f5e4c5');
    rect(g,263,10,5,32,'#c99489');rect(g,264,11,2,28,'#e6b0a0');rect(g,313,10,5,32,'#c99489');rect(g,315,11,2,28,'#e6b0a0');rect(g,263,9,55,2,'#9d8068');rect(g,266,41,50,3,'#e9d1ad');
    layerFurniture(g,p,.32,.49,191,77,12,()=>{oval(g,0,-2,66,6,'#a89c80');oval(g,0,-3,63,5,'#d1c7a4');for(let i=-55;i<56;i+=7)rect(g,i,-5,1,4,'#b8b08d');});
    layerFurniture(g,p,.06,.22,67,67,40,()=>{
      rect(g,-16,-38,32,37,'#9a7655');rect(g,-14,-36,28,33,'#c9a276');
      for(let j=0;j<3;j++){rect(g,-14,-27+j*10,28,2,'#997654');for(let i=0;i<5;i++){const h=6+rnd(i+j*7)*3;rect(g,-12+i*5,-27+j*10-h,3,h,['#7f9d91','#bd8776','#dfc58e','#9ba8b8','#d4aa80'][(i+j)%5]);rect(g,-11+i*5,-25+j*10-h,1,2,'#e8d4af');}}
      rect(g,-13,-1,3,3,'#795e49');rect(g,10,-1,3,3,'#795e49');
    });
    layerFurniture(g,p,.23,.40,120,67,46,()=>{
      rect(g,-15,-20,31,18,'#b88c69');rect(g,-17,-23,35,4,'#d7b78c');rect(g,-13,-18,12,13,'#d0a77c');rect(g,2,-18,12,13,'#d0a77c');rect(g,-3,-13,1,2,'#85674e');rect(g,5,-13,1,2,'#85674e');rect(g,-13,-2,3,3,'#805f49');rect(g,11,-2,3,3,'#805f49');
      rect(g,-5,-30,10,7,'#b37f67');line(g,0,-30,0,-44,'#6c8d60');oval(g,-4,-40,4,2,'#9bb183');oval(g,4,-36,4,2,'#7a9b70');oval(g,2,-45,3,2,'#a5b88a');
    });
    layerFurniture(g,p,.84,.96,300,68,38,()=>{
      rect(g,-12,-3,25,4,'#a9a384');rect(g,-8,-34,4,31,'#c9b58c');rect(g,7,-22,4,19,'#c9b58c');
      for(let i=0;i<9;i++)rect(g,-8,-32+i*3,4,1,'#a89773');rect(g,-13,-35,22,4,'#9da78d');rect(g,2,-23,17,4,'#b1b89a');
    });
    layerFurniture(g,p,.50,.73,213,69,26,()=>{
      rect(g,-33,-2,5,3,'#896951');rect(g,28,-2,5,3,'#896951');
      round(g,-35,-21,70,17,4,'#b77a60');round(g,-32,-20,64,13,3,'#d99c78');round(g,-37,-12,8,11,3,'#c48a6d');round(g,29,-12,8,11,3,'#c48a6d');
      round(g,-28,-10,27,7,2,'#e5af86');round(g,1,-10,27,7,2,'#e5af86');rect(g,-27,-9,25,1,'#f0c49a');rect(g,2,-9,24,1,'#f0c49a');rect(g,-1,-18,1,6,'#bf8769');
      rect(g,-23,-18,10,8,'#a8b99e');rect(g,-22,-17,8,1,'#c8d2ae');rect(g,16,-17,9,7,'#eed0a3');
    });
    layerFurniture(g,p,.40,.53,157,38,28,()=>{
      rect(g,-17,-21,26,21,'#a78461');rect(g,-15,-19,22,17,'#f7e9cc');poly(g,[[-13,-4],[-7,-14],[-1,-8],[5,-16],[5,-4]],'#97ac96');oval(g,1,-15,3,3,'#d9b982');
      rect(g,17,-26,18,23,'#b49371');rect(g,19,-24,14,19,'#f6e7c9');line(g,26,-9,26,-18,'#8f9c6f');oval(g,23,-18,3,2,'#d4a492');oval(g,28,-20,3,2,'#d4a492');
    });
    layerFurniture(g,p,.73,.85,255,67,38,()=>{
      rect(g,-1,-23,2,22,'#8f8065');rect(g,-7,-2,14,2,'#8f8065');
      poly(g,[[-9,-22],[-5,-35],[5,-35],[11,-22]],'#dfb17e');rect(g,-7,-23,16,2,'#b98b62');
    });
    if(p>.92){g.save();g.globalAlpha=clamp((p-.92)/.08)*.2;oval(g,256,49,22,25,'#ffe4a3');g.restore();}
    for(let i=0;i<24;i++){const x=48+i*(274/24),filled=clamp(p*24-i);rect(g,x,84,10,2,'#a37d60');if(filled>0)rect(g,x,84,10*filled,1,'#e3c29a');}
    rect(g,catFrontX(p),82,1,4,'#f7dfb4');
    parcel(g,21,69,12,10);parcel(g,24,61,10,8);rect(g,20,79,17,2,'#95745a');
    for(const q of house.parcels){
      g.save();g.globalAlpha=clamp((4.2-q.age)/1.7);parcel(g,q.x,q.y,12,9);
      if(q.age>1.5){line(g,q.x,q.y,q.x-3,q.y-3,'#d8ad77');line(g,q.x+12,q.y,q.x+15,q.y-3,'#e8c28f');}g.restore();
    }
    const observer=house.inspector;
    actor(g,e,observer.id,observer.x,observer.y,jumped=>finished&&!jumped?sleepingCat(g,0,0,house.time,observer.coat):cat(g,0,0,house.time*.28,-1,observer.coat,false,{walking:false}),{h:23,w:28});
    const helper=house.assembler;
    actor(g,e,helper.id,helper.x,helper.y,()=>cat(g,0,0,helper.gait,helper.dir,helper.coat,false,{walking:helper.walking}),{h:23,w:25});
    if(!helper.walking&&!finished){line(g,helper.x+5,helper.y-6,helper.x+10,helper.y-11+Math.sin(house.time*7)*2,'#e8c799',2);rect(g,helper.x+8,helper.y-13,4,2,'#9e9d83');}
    for(const w of [...house.couriers].sort((a,b)=>a.y-b.y)){
      const unload=w.phase==='unload'?clamp(w.timer/.72):0,wobble=incident&&s.event===0?Math.sin(house.time*10+w.speed)*.12:0;
      actor(g,e,w.id,w.x,w.y,jumped=>w.phase==='sleep'&&!jumped?sleepingCat(g,0,0,house.time+w.speed,w.coat):cat(g,0,0,w.gait,w.dir,w.coat,w.carrying&&!jumped,{walking:w.walking,unload,wobble}),{h:23,w:27,kind:'cats',carrying:w.carrying});
    }
    if(incident){
      const w=house.couriers.find(w=>w.carrying)||house.couriers[0];
      bubble(g,incident&&s.event===0?w.x:helper.x,incident&&s.event===0?w.y-25:helper.y-27);
      if(s.event===1&&a>1.1)sparks(g,213,58,house.time,['#edd4a2','#c0bc94'],6,7);
    }
    const kitten=house.kitten;
    function drawKitten(){
      if(kitten.visibility<.02)return;g.save();g.globalAlpha=kitten.visibility;
      actor(g,e,kitten.id,kitten.x,kitten.y,jumped=>kitten.phase==='perch'&&finished&&!jumped?sleepingCat(g,0,0,house.time+.8,kitten.coat):cat(g,0,0,kitten.gait,kitten.dir,kitten.coat,false,{walking:false}),{h:23,w:27});g.restore();
    }
    if(kitten.phase==='peek')drawKitten();
    const boxRows=furnitureRevealRows(p,.93,.98,18);
    if(boxRows>0){
      layerFurniture(g,p,.93,.98,310,78,18,()=>{parcel(g,-13,-17,26,17);});
      if(boxRows>=16){
        const open=house.lid,wobble=stuck?Math.sin(house.boxPhase)*(1+n)*.035:0;
        g.save();g.translate(310,61);g.rotate(wobble);
        poly(g,[[-13,0],[-18-open*5,-open*10],[-5,-open*5],[0,0]],'#e4bb86');
        poly(g,[[0,0],[4,-open*4],[17+open*4,-open*11],[13,0]],'#efcd99');g.restore();
      }
      if(kitten.phase==='peek'){rect(g,298,70,24,7,'#d8ab74');rect(g,299,71,22,1,'#f0cc96');}
      hotspot(e,'mystery-box',310,79,30,23);
    }
    if(kitten.phase!=='peek')drawKitten();
    if(stuck){arrow(g,310,49,t);bubble(g,helper.x,helper.y-27,n?'!':'?');if(n===1)bubble(g,310,42,'?');}
    layerFurniture(g,p,.91,.98,146,14,7,()=>{line(g,-97,-4,98,-4,'#b5a184');for(let i=0;i<14;i++)rect(g,-94+i*14,-3+(i%2),1,2,finished?'#fff1b7':'#d6bf92');});
    sign(g,p,210,6,'cats');
    if(done>0&&done<2.5)confetti(g,done,['#ead2a5','#c9a0a0','#bbccb1']);
    if(burst>0)sparks(g,catFrontX(p)-9,64,t,['#e6b598','#f7dfad','#b2c9b4'],12,13);
  }

  /* ---------------- Ocean: a submarine cruising toward the surface ---------------- */
  function oceanFish(g,x,y,dir,size,color) {
    oval(g,x,y,size,size*.45,color);
    poly(g,dir>0?[[x-size+1,y],[x-size-size*.7,y-size*.55],[x-size-size*.7,y+size*.55]]:[[x+size-1,y],[x+size+size*.7,y-size*.55],[x+size+size*.7,y+size*.55]],color);
    rect(g,x+(dir>0?size*.5:-size*.5),y-1,1,1,'#eaffff');
  }
  function submarineDraw(g,t,finished) {
    // body
    oval(g,0,0,15,7,finished?'#e07a56':'#d96a4a');
    oval(g,0,3,13,3,'#b84a35');
    poly(g,[[-13,-3],[-19,-7],[-17,0],[-19,7],[-13,3]],'#a83f2e');
    rect(g,-5,-13,10,5,'#b84a35');rect(g,2,-17,2,5,'#a83f2e');
    oval(g,4,-2,4,3,'#bfe9ef');rect(g,3,-3,2,2,'#eaffff');
    const pr=t*9;line(g,-17,-4,-17+Math.sin(pr)*4,4,'#7d3326',1);line(g,-17,4,-17+Math.sin(pr)*4,-4,'#7d3326',1);
    rect(g,-12,7,3,3,'#8f3828');rect(g,8,7,3,3,'#8f3828');
  }
  function ocean(g,p,t,done,burst,e) {
    const s=e&&e.story,phase=s?s.phase:'work',incident=phase==='incident',stuck=phase==='stuck',resolving=phase==='resolve';
    const n=s?s.nudges:0,finished=phase==='complete'||p>=1||done>0;
    const pal=cfgOf('ocean').palette;
    rect(g,0,0,W,H,gradient(g,'#2b7f9e','#0a2840'));
    // sun rays
    g.save();g.globalAlpha=.1;
    poly(g,[[30,0],[70,0],[40,H],[10,H]],'#dff6f2');
    poly(g,[[150,0],[185,0],[160,H],[125,H]],'#dff6f2');
    poly(g,[[270,0],[305,0],[290,H],[255,H]],'#dff6f2');g.restore();
    rect(g,0,0,W,3,'#bfe9ef');
    // distant fish silhouettes
    for(let i=0;i<6;i++){
      const dir=i%2?1:-1, x=((i*61+t*4*(dir>0?1:-1))%400+400)%400-24,y=16+i*6+rnd(i+3)*4;
      g.save();g.globalAlpha=.34;oceanFish(g,x,y,dir,4,pal.school[0]);g.restore();
    }
    // rising bubbles
    for(let i=0;i<14;i++){
      const u=(t*.16+rnd(i+50))%1,x=rnd(i+90)*W,y=H-6-u*(H-12),r=1+rnd(i+9)*2;
      g.save();g.globalAlpha=.5;oval(g,x,y,r,r*.8,'#bfe9ef');g.restore();
      rect(g,x-r*.3,y-r*.3,1,1,'#eaffff');
    }
    // seabed
    poly(g,[[0,76],[40,70],[90,78],[150,71],[210,78],[270,70],[330,77],[352,72],[352,88],[0,88]],'#163f4d');
    line(g,0,76,40,70,'#2b6472');line(g,40,70,90,78,'#2b6472');line(g,90,78,150,71,'#2b6472');line(g,150,71,210,78,'#2b6472');line(g,210,78,270,70,'#2b6472');line(g,270,70,330,77,'#2b6472');line(g,330,77,352,72,'#2b6472');
    for(let i=0;i<5;i++){
      const x=18+i*68,base=84,h=10+rnd(i+11)*8,sway=Math.sin(t*1.6+i)*2;
      line(g,x,base,x+sway*.4,base-h*.5,'#2e7d6b',2);line(g,x+sway*.4,base-h*.5,x+sway,base-h,'#3f9377',2);
    }
    for(let i=0;i<4;i++)oval(g,50+i*80,82,5+rnd(i+30)*3,2,'#0f323e');
    // submarine keeps pace with the loaded front
    const subX=36+(W-84)*clamp(p),subY=56+Math.sin(t*2.1)*2.5;
    for(let i=0;i<3;i++){
      const u=(t*.8+i*.25)%1;g.save();g.globalAlpha=.6*(1-u);oval(g,subX-16-u*10,subY+2-u*6,1.5,1.5,'#bfe9ef');g.restore();
    }
    actor(g,e,'submarine',subX,subY,jumped=>{g.save();submarineDraw(g,t,finished||jumped);g.restore();},{h:24,w:32,kind:'ocean',hop:12});
    // fish school travelling ahead of the submarine
    const ahead=2+Math.floor(clamp(p)*5);
    for(let i=0;i<ahead;i++){
      const x=subX+30+i*22,y=30+(i%3)*10+Math.sin(t*3+i)*2;
      g.save();g.globalAlpha=.85;oceanFish(g,x,y,1,4,pal.fish[i%3]);g.restore();
    }
    if(incident){
      sparks(g,subX,subY-8,t,['#bfe9ef','#8fd0d8','#eaffff'],8,10);
      bubble(g,subX,subY-18);
    }
    if(stuck){arrow(g,subX+18,46,t);bubble(g,subX,subY-18,n?'!':'?');}
    if(finished){
      for(let i=0;i<10;i++){
        const x=((t*30+i*37)%400)-24,y=18+i*6;
        g.save();g.globalAlpha=.8;oceanFish(g,x,y,1,5,pal.fish[i%3]);g.restore();
      }
    }
    sign(g,p,207,8,'ocean');
    if(done>0&&done<2.5)confetti(g,done,['#8fd0d8','#f2c98a','#bfe9ef']);
    if(burst>0)sparks(g,subX,subY-6,t,['#bfe9ef','#8fd0d8','#eaffff'],12,13);
  }

  /* ---------------- Desert: a camel caravan crossing toward the oasis ---------------- */
  function camelDraw(g,t,finished) {
    const gait=t*6;
    // legs
    for(let i=0;i<4;i++){const lx=-10+i*7,sw=Math.sin(gait+i*Math.PI)*2;rect(g,lx,0,2,7,'#9a6536');rect(g,lx+sw,7,2,2,'#7d4f28');}
    oval(g,0,-5,14,8,'#c88a54');oval(g,0,-1,12,3,'#a86f3e');
    oval(g,-3,-11,7,5,'#b87a46');
    rect(g,7,-16,5,10,'#c88a54');rect(g,11,-19,6,5,'#b87a46');rect(g,14,-18,1,1,'#3a2a1a');rect(g,11,-20,2,2,'#8f5f38');
    line(g,-14,-4,-17,-8,'#8f5f38');
    rect(g,-6,-13,10,6,'#8f6b3f');rect(g,-4,-14,6,2,'#6f5230');
    if(finished){rect(g,-8,-2,16,1,'#7d4f28');}
  }
  function desert(g,p,t,done,burst,e) {
    const s=e&&e.story,phase=s?s.phase:'work',incident=phase==='incident',stuck=phase==='stuck';
    const n=s?s.nudges:0,finished=phase==='complete'||p>=1||done>0;
    const pal=cfgOf('desert').palette;
    rect(g,0,0,W,H,gradient(g,'#f7d9a0','#e8b97c'));
    oval(g,64,15,11,11,'#ffe9b0');oval(g,63,14,8,8,'#fff3cf');
    for(let i=0;i<4;i++){const x=((i*83+t*.5)%420)-30;oval(g,x,16+i%2*7,16,3,'#f3dfb4');oval(g,x+8,13+i%2*7,8,4,'#f7e6c2');}
    poly(g,[[0,48],[50,36],[110,46],[170,33],[230,47],[290,36],[352,45],[352,62],[0,62]],'#d9a86a');
    poly(g,[[0,55],[40,48],[100,56],[160,47],[220,57],[280,48],[352,56],[352,70],[0,70]],'#c98f52');
    rect(g,0,68,W,20,'#b97f45');rect(g,0,71,W,2,'#d0a066');
    for(let i=0;i<6;i++){const x=24+i*60;rect(g,x,66,3,12,'#4f8a54');rect(g,x-3,69,3,2,'#4f8a54');rect(g,x+3,67,3,2,'#4f8a54');oval(g,x,64,2,2,'#6aa86b');}
    for(let i=0;i<4;i++)oval(g,40+i*82,82,5+rnd(i+7)*3,2,'#9c6a3a');
    // birds
    for(let i=0;i<3;i++){const x=((i*97+t*6)%420)-30,y=20+i*8;line(g,x,y,x+3,y-2,'#8a5a34');line(g,x+3,y-2,x+6,y,'#8a5a34');}
    const camelX=36+(W-84)*clamp(p),camelY=62+Math.sin(t*2)*1.5;
    actor(g,e,'camel',camelX,camelY,jumped=>{g.save();camelDraw(g,t,finished||jumped);g.restore();},{h:26,w:30,kind:'desert',hop:12});
    // caravan followers ahead
    for(let i=0;i<2+Math.floor(clamp(p)*3);i++){
      const x=camelX+32+i*20,y=34+(i%2)*10+Math.sin(t*3+i)*2;
      oval(g,x,y,4,2,'#a86f3e');rect(g,x-1,y+2,1,3,'#8f5f38');
    }
    if(incident){sparks(g,camelX,camelY-10,t,['#e9c98f','#d9a86a','#f7e6c2'],8,10);bubble(g,camelX,camelY-20);}
    if(stuck){arrow(g,camelX+18,46,t);bubble(g,camelX,camelY-20,n?'!':'?');}
    if(finished){
      // oasis palm on the right
      line(g,312,74,312,52,'#7a5530',2);
      for(let i=0;i<5;i++){const a=-Math.PI/2+(i-2)*.5;line(g,312,53,312+Math.cos(a)*12,53+Math.sin(a)*6,'#4f8a54',2);}
      oval(g,308,58,3,3,'#c98f52');oval(g,316,59,3,3,'#b97f45');
      for(let i=0;i<8;i++){const x=((t*26+i*41)%400)-24,y=22+i*6;oval(g,x,y,4,2,pal.fish[0]);}
    }
    sign(g,p,207,8,'desert');
    if(done>0&&done<2.5)confetti(g,done,['#e9c991','#c98f52','#f3dfb4']);
    if(burst>0)sparks(g,camelX,camelY-8,t,['#e9c98f','#f7e6c2','#d9a86a'],12,13);
  }

  const THEME_DRAW={space,forest,cats,ocean,desert};
  const THEMES = Object.fromEntries(Object.entries(THEME_CONFIG).map(([key,cfg])=>[key,{
    name:cfg.name, background:cfg.background, frame:cfg.frame, shadow:cfg.shadow, duration:cfg.duration, draw:THEME_DRAW[key]
  }]));
  // Pre-rendered soft drop shadow (radial-gradient ellipse) cached per theme and
  // size. Replaces a per-frame ctx.filter blur, which is expensive and often
  // unsupported on older WebViews.
  const softShadowCache = new Map();
  function getSoftShadow(theme, bw, bh, makeCanvas) {
    const key = theme + '|' + Math.round(bw) + '|' + Math.round(bh);
    let c = softShadowCache.get(key);
    if (c) return c;
    const sw = Math.ceil(bw * 1.12), shh = Math.max(8, Math.ceil(bh * 0.34));
    c = makeCanvas(sw, shh);
    const l = c.getContext('2d');
    const def = THEMES[theme];
    const gx = sw / 2, gy = shh / 2;
    const rg = l.createRadialGradient(gx, gy, 1, gx, gy, sw / 2);
    rg.addColorStop(0, def.shadow);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = rg;
    l.save();
    l.translate(gx, gy); l.scale(1, shh / sw); l.translate(-gx, -gy);
    l.beginPath(); l.ellipse(gx, gy, sw / 2, sw / 2, 0, 0, TAU); l.fill();
    l.restore();
    softShadowCache.set(key, c);
    return c;
  }

  function renderFrame(ctx,theme,p,t,done,width,height,makeCanvas,buffer,burst=0,e=null) {
    const def=THEMES[theme];
    buffer=buffer||makeCanvas(W,H);const g=buffer.getContext('2d');
    g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);if(e)e.actors=[];def.draw(g,clamp(p),t,done,burst,e);drawPlayTargets(g,e,t);debris(g,e,t);
    const bw=Math.min(width-34,width*.9,1080,Math.max(100,height-40)*(W/H)),bh=bw/(W/H),x=(width-bw)/2,y=(height-bh)/2-4,r=bh/2;
    const m=e&&e.motion||{lift:0,press:0,shake:0,tilt:0,tug:0};
    const shakeX=Math.sin(t*71)*m.shake,shakeY=Math.cos(t*61)*m.shake*.48;
    const rotation=m.tilt+Math.sin(t*53)*m.shake*.0014,sx=1+m.press*.4,sy=1-m.press;
    const cx=x+bw/2,cy=y+bh/2;
    const sh=getSoftShadow(theme,bw,bh,makeCanvas);
    ctx.save();
    ctx.globalAlpha*=.65;
    ctx.drawImage(sh,x-bw*.06,y+bh+10-sh.height/2);
    ctx.restore();
    ctx.save();ctx.translate(cx+shakeX+m.tug,cy+m.lift+shakeY);ctx.rotate(rotation);ctx.scale(sx,sy);ctx.translate(-cx,-cy);
    round(ctx,x-10,y-10,bw+20,bh+20,r+10,def.frame[3]);
    const edge=ctx.createLinearGradient(0,y-10,0,y+bh+10);edge.addColorStop(0,def.frame[0]);edge.addColorStop(.13,def.frame[1]);edge.addColorStop(.82,def.frame[2]);edge.addColorStop(1,def.frame[3]);
    round(ctx,x-9,y-9,bw+18,bh+18,r+9,edge);
    ctx.lineWidth=1.3;round(ctx,x-7,y-7,bw+14,bh+14,r+7,null,theme==='space'?'#a4bac4':'#fff9eb');
    round(ctx,x-1,y-1,bw+2,bh+2,r+1,def.frame[3]);
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,bw,bh,r);ctx.clip();ctx.imageSmoothingEnabled=false;ctx.drawImage(buffer,x,y,bw,bh);ctx.restore();
    const glass=ctx.createLinearGradient(0,y,0,y+bh);glass.addColorStop(0,'rgba(255,255,255,.11)');glass.addColorStop(.25,'rgba(255,255,255,.015)');glass.addColorStop(.8,'rgba(255,255,255,0)');glass.addColorStop(1,'rgba(14,25,30,.08)');
    round(ctx,x,y,bw,bh,r,glass);
    ctx.lineWidth=1;round(ctx,x+.5,y+.5,bw-1,bh-1,r-1,null,theme==='space'?'rgba(209,245,245,.36)':'rgba(255,255,255,.75)');
    ctx.restore();
    const brandCfg=cfgOf(theme);
    const brandY=y+bh+15;
    if(height-(y+bh)>=26 && (brandCfg.brandName||brandCfg.tagline||brandCfg.logo)){
      drawBrand(ctx,brandCfg,width/2,brandY,bw,1);
    }
    return {buffer,bounds:{x,y,w:bw,h:bh,cx:cx+shakeX+m.tug,cy:cy+m.lift+shakeY,rotation,sx,sy}};
  }
  function createAudioTracker(theme){
    return {theme,initialized:false,clock:0,phase:null,people:{},reactions:{},charge:0,meteorIds:[],lid:0,done:0,bloom:false,loops:{}};
  }
  function audioPeople(e){
    if(e.spaceCrew)return [...e.spaceCrew.couriers,{...e.spaceCrew.engineer,id:'astronaut-engineer'},{...e.spaceCrew.robot,id:'repair-robot'}];
    if(e.forestGrove)return [{...e.forestGrove.gardener,id:'gardener'},...e.forestGrove.residents];
    if(e.catHouse)return [...e.catHouse.couriers,e.catHouse.assembler,e.catHouse.inspector,e.catHouse.kitten];
    return [];
  }
  function syncThemeAudio(tracker,e,sound,options={}){
    const s=e.story,theme=tracker.theme,p=options.progress===undefined?s.p:options.progress;
    const phase=options.phase||s.phase,time=options.time===undefined?s.clock:options.time;
    const done=options.done===undefined?s.done:options.done,paused=!!options.paused;
    if(tracker.initialized&&s.clock+1e-5<tracker.clock){sound.reset&&sound.reset();Object.assign(tracker,createAudioTracker(theme));}
    sound.setPaused&&sound.setPaused(paused);
    const initialized=tracker.initialized;
    const emit=(name,x,id,extra={})=>{if(initialized&&!paused)sound.play(name,{pan:clamp((x===undefined?W/2:x)/W*2-1,-1,1),id,...extra});};
    const loop=(name,on)=>{on=!!on&&!paused;if(tracker.loops[name]!==on){sound.loop(name,on);tracker.loops[name]=on;}};
    const people={},byId={};
    for(const w of audioPeople(e)){
      const prior=tracker.people[w.id],visible=w.visibility===undefined||w.visibility>.15;
      const person={x:w.x,gait:w.gait||0,step:Math.floor((w.gait||0)*9/Math.PI),walking:!!w.walking,
        carrying:!!w.carrying,deliveries:w.deliveries||0,phase:w.phase,jumping:!!w.jump,route:w.route||0,visible,type:w.type};
      people[w.id]=person;byId[w.id]=w;
      if(!prior||!visible)continue;
      const flying=w.type==='bird'||w.type==='butterfly';
      if(person.walking&&!flying&&person.step!==prior.step)emit('step',w.x,w.id,{variant:person.step%4,level:w.id==='gardener'?1:theme==='forest'?.5:.7});
      if(!prior.carrying&&person.carrying)emit('pickup',w.x,w.id);
      if(person.deliveries>prior.deliveries){
        emit('putdown',w.x+9,w.id);
        if(theme==='cats'&&Math.abs(e.catHouse.assembler.x-w.x)<35)emit('assemble',w.x,w.id,{level:.55});
      }
      if(!prior.jumping&&person.jumping)emit('jump',w.x,w.id);
      if(prior.jumping&&!person.jumping)emit('land',w.x,w.id);
      if(w.type==='bird'&&w.visibility>.5&&person.walking&&(!prior.walking||person.route!==prior.route||!prior.visible))emit('bird',w.x,w.id,{variant:w.id==='forest-bluebird'?1:0});
      if(w.id==='box-kitten'&&!prior.visible&&person.visible)emit('meow',w.x,w.id,{level:.65});
    }
    const reactions={};
    for(const [id,q] of Object.entries(e.reactions||{})){
      const previous=tracker.reactions[id];reactions[id]=q.age;
      if(previous!==undefined&&previous<.66&&q.age>=.66)emit('land',people[id]&&people[id].x,id);
    }
    if(initialized&&tracker.phase!==phase){
      if(phase==='incident')emit('incident',W*.55,'story',{variant:s.event});
      if(phase==='resolve')emit('resolve',W*.72,'story');
      if(phase==='complete')emit('complete',W/2,'story');
    }
    if(theme==='space'){
      const charge=Math.floor(clamp(p)*12);
      if(charge>tracker.charge)emit('charge',26+Math.min(11,charge-1)*14,'battery',{variant:charge});
      tracker.charge=charge;
      const meteors=spaceSkyState(time).meteors.filter(m=>m.alpha>.2);
      for(const m of meteors)if(!tracker.meteorIds.includes(m.id))emit('meteor',m.x,'meteor-'+m.id,{level:.55});
      tracker.meteorIds=meteors.map(m=>m.id);
      if(phase==='complete'&&done>=.75&&(tracker.phase!=='complete'||tracker.done<.75))emit('launch',270,'rocket');
      loop('thrust',phase==='complete'&&done>=.75&&done<3.6);
    }
    if(theme==='forest'){
      const reaction=e.reactions&&e.reactions.gardener;
      loop('water',phase!=='stuck'&&phase!=='complete'&&p<1&&(!reaction||reaction.age>=.9));
      loop('rain',(phase==='stuck'&&s.nudges>=2)||phase==='resolve');
      const bloom=phase==='resolve'&&s.age>=.18;
      if(bloom&&!tracker.bloom)emit('bloom',W/2,'flowers',{level:.65});
      tracker.bloom=bloom;
    }
    if(theme==='cats'){
      const lid=e.catHouse.lid;
      for(const mark of [.18,.6])if(tracker.lid<mark&&lid>=mark)emit('box-open',310,'mystery-box',{variant:mark});
      tracker.lid=lid;
      loop('purr',phase==='complete');
    }
    loop('ambience',true);
    tracker.people=people;tracker.reactions=reactions;tracker.phase=phase;tracker.clock=s.clock;tracker.done=done;tracker.initialized=true;
    return tracker;
  }
  function mount(canvas,theme,options={}) {
    const def=THEMES[theme],ctx=canvas.getContext('2d');
    const makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
    const e={theme,story:progressStory(theme),actors:[],targets:createPlayTargets(theme),reactions:{},drops:[],ripples:[],hoverActor:null,
      motion:{lift:0,press:0,shake:0,tilt:0,tug:0},velocity:{lift:0,press:0,tilt:0,tug:0}};
    const state={time:0,held:false,heldAt:0,hover:false,paused:false,burst:0,bounds:null,buffer:makeCanvas(W,H),downX:0,dragged:false,pointer:null,frames:0,lastFpsAt:0,currentFps:0,longFrames:0};
    const query=new URLSearchParams(location.search),fixed=query.has('progress')?clamp(Number(query.get('progress'))):null;
    const still=query.get('still')==='1',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    // External mode: a host (browser extension, download monitor) supplies progress each frame.
    const external=typeof options.progress==='function';
    // Frame-rate cap: reduced motion targets 30 fps; hosts may pass options.maxFps.
    const maxFps=reduced?30:(Number(options.maxFps)>0?Math.min(60,Number(options.maxFps)):60);
    let frameAcc=0;
    let extDone=0,extClock=0,extPhase='work';
    const sound=root.ThemedAudio?root.ThemedAudio.create(theme):{activate(){},play(){},loop(){},setPaused(){},reset(){},destroy(){},stats(){return {unlocked:false,active:false,events:0};}};
    let audioTracker=createAudioTracker(theme);
    if(theme==='space')e.spaceCrew=still?spaceCrewSnapshot(fixed||0,18,fixed>=1?3.2:0):createSpaceCrew();
    if(theme==='forest')e.forestGrove=still?forestGroveSnapshot(fixed||0,18,fixed>=1?3.2:0):createForestGrove();
    if(theme==='cats')e.catHouse=still?catHouseSnapshot(fixed||0,25,fixed>=1?3.2:0):createCatHouse();
    let cw=0,ch=0,dpr=1,last=performance.now(),lastAria=-1,raf=0;
    canvas.setAttribute('role','progressbar');canvas.setAttribute('aria-label',def.name+'，点击启用音效，点击角色会跳跃，M键静音');
    canvas.setAttribute('aria-valuemin','0');canvas.setAttribute('aria-valuemax','100');canvas.tabIndex=0;
    function resize(){
      const r=canvas.getBoundingClientRect();cw=r.width;ch=r.height;dpr=Math.min(2,devicePixelRatio||1);
      const pixelWidth=Math.round(cw*dpr),pixelHeight=Math.round(ch*dpr);
      if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){canvas.width=pixelWidth;canvas.height=pixelHeight;}
      if(still)raf=requestAnimationFrame(tick);
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
    function point(event){const r=canvas.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top};}
    function world(v){
      const b=state.bounds;if(!b)return {x:-100,y:-100};
      const dx=v.x-b.cx,dy=v.y-b.cy,c=Math.cos(b.rotation),sn=Math.sin(b.rotation);
      return {x:((dx*c+dy*sn)/b.sx+b.w/2)/b.w*W,y:((-dx*sn+dy*c)/b.sy+b.h/2)/b.h*H};
    }
    function hit(v){const q=world(v),yy=q.y-H/2,rr=H/2;
      return q.y>=-3&&q.y<=H+3&&(q.x>=rr&&q.x<=W-rr||Math.hypot(q.x-(q.x<W/2?rr:W-rr),yy)<=rr+3);
    }
    function actorAt(q){
      const inside=o=>q.x>=o.x-o.w/2&&q.x<=o.x+o.w/2&&q.y>=o.y-o.h&&q.y<=o.y+6;
      return [...e.actors].reverse().find(o=>o.kind!=='prop'&&inside(o))||[...e.actors].reverse().find(inside);
    }
    function jump(id,quiet=false){
      const o=e.actors.find(a=>a.id===id);if(!o||o.kind==='prop')return;
      const old=e.reactions[id];if(old&&old.age<.65)return;
      e.reactions[id]={age:0};
      if(!quiet){sound.play('jump',{id,pan:clamp(o.x/W*2-1,-1,1)});if(theme==='cats')sound.play('meow',{id,pan:clamp(o.x/W*2-1,-1,1),level:.55});if(id.includes('bird'))sound.play('bird',{id,level:.65});}
      if(o.carrying){
        e.drops.push({x:o.x+7,y:o.y-5,age:0,dir:Math.random()<.5?-1:1,kind:o.kind});
        const hauler=e.spaceCrew&&e.spaceCrew.couriers.find(w=>w.id===id);
        if(hauler){hauler.carrying=false;hauler.phase='return';hauler.timer=0;}
        const mover=e.catHouse&&e.catHouse.couriers.find(w=>w.id===id);
        if(mover){mover.carrying=false;mover.phase='return';mover.timer=0;}
      }
    }
    function interact(q){
      const pt=playTargetAt(q,e.targets);
      if(pt){
        const ok=collectPlayTarget(e.story,pt,state.time);
        state.burst=1.1;e.motion.shake=Math.max(e.motion.shake,4);
        sound.play('click',{id:'bar',pan:clamp(q.x/W*2-1,-1,1)});
        e.ripples.push({x:q.x,y:q.y,age:0});
        canvas.dataset.lastInteraction='play:'+pt.id;
        canvas.dataset.collect=String(e.story.collect);
        if(ok&&e.story.collect>=e.story.collectTotal)state.burst=1.25;
        return;
      }
      const o=actorAt(q);state.burst=1.1;e.motion.shake=Math.max(e.motion.shake,o?4:8);
      sound.play('click',{id:'bar',pan:clamp(q.x/W*2-1,-1,1)});
      e.velocity.lift-=45;e.velocity.press+=.35;
      e.ripples.push({x:q.x,y:q.y,age:0});
      if(!external){
        const gained=boostStory(e.story,o?BOOST_ACTOR:BOOST_BAR,state.time);
        canvas.dataset.boost=gained?'on':'cooldown';
        if(gained){const cb=e.story.combo||0;state.burst=1.1+.18*cb;}
      }else canvas.dataset.boost='external';
      if(o){jump(o.id);canvas.dataset.lastInteraction=o.kind==='prop'?'prop:'+o.id:'jump:'+o.id;
        e.story.tapActor=o.id;e.story.tapKind=o.kind;e.story.tapAge=0;}
      else canvas.dataset.lastInteraction='bar-shake';
      if(nudgeStory(e.story)){
        e.motion.shake=10+e.story.nudges*2;e.velocity.press+=.55;
        for(const a of e.actors)if(a.kind!=='prop')jump(a.id,true);
        if(!o||o.kind==='prop')sound.play('jump',{id:'crew',level:.7});
      }
    }
    function down(event){
      const v=point(event);if(!hit(v))return;event.preventDefault();canvas.focus({preventScroll:true});
      sound.activate();
      state.held=true;state.hover=true;state.heldAt=performance.now();state.downX=v.x;state.dragged=false;state.pointer=v;
      canvas.setPointerCapture(event.pointerId);interact(world(v));
    }
    function move(event){
      const v=point(event);state.pointer=v;state.hover=hit(v);const o=actorAt(world(v));e.hoverActor=state.hover&&o?o.id:null;
      canvas.style.cursor=state.held?'grabbing':state.hover?'pointer':'default';
      if(state.held&&Math.abs(v.x-state.downX)>6)state.dragged=true;
    }
    function release(){if(state.held){e.velocity.lift-=85;e.velocity.press-=.8;e.motion.shake=Math.max(e.motion.shake,4);sound.play('release',{id:'bar',level:.65});}state.held=false;canvas.style.cursor=state.hover?'pointer':'default';}
    function leave(){if(!state.held){state.hover=false;e.hoverActor=null;}}
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('pointerleave',leave);
    function reset(){Object.assign(e.story,progressStory(theme));e.targets=createPlayTargets(theme);if(theme==='space')e.spaceCrew=createSpaceCrew();if(theme==='forest')e.forestGrove=createForestGrove();if(theme==='cats')e.catHouse=createCatHouse();e.reactions={};e.drops=[];e.ripples=[];state.paused=false;sound.reset();sound.setPaused(false);audioTracker=createAudioTracker(theme);state.burst=1;canvas.dataset.lastInteraction='reset';}
    const onKey=event=>{
      if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
      if(document.activeElement===canvas&&['KeyR','Space','Enter'].includes(event.code))sound.activate();
      if(event.code==='KeyR')reset();
      if(event.code==='Space'){event.preventDefault();state.paused=!state.paused;sound.setPaused(state.paused);}
      if(event.code==='Enter'&&document.activeElement===canvas){event.preventDefault();interact({x:W*.7,y:H*.5});}
    };
    addEventListener('keydown',onKey);
    function spring(key,target,k,damp,dt){const m=e.motion,v=e.velocity;v[key]+=((target-m[key])*k-v[key]*damp)*dt;m[key]+=v[key]*dt;}
    function tick(now){
      const dt=Math.min(.04,Math.max(0,(now-last)/1000));last=now;
      if(!still){ frameAcc+=dt; const interval=1/maxFps; if(frameAcc<interval){raf=requestAnimationFrame(tick);return;} frameAcc=Math.max(0,frameAcc-interval); }
      if(state.lastFpsAt===0)state.lastFpsAt=now;
      state.frames++;
      const sampleMs=now-state.lastFpsAt;
      if(sampleMs>=1000){
        state.currentFps=Math.round(state.frames*1000/sampleMs);
        state.frames=0;state.lastFpsAt=now;
        if(typeof options.onFrame==='function')options.onFrame({fps:state.currentFps,longFrames:state.longFrames});
        state.longFrames=0;
      }
      if(dt>1/30)state.longFrames++;
      // Hosts may mount into a detached node; keep the loop alive until layout exists.
      if(cw<=0||ch<=0){raf=requestAnimationFrame(tick);return;}
      const extP=external?clamp(options.progress()):null;
      const extPaused=external&&typeof options.paused==='function'&&options.paused();
      if(!state.paused&&!extPaused){
        state.time+=dt;extClock+=dt;
        const fast=state.held&&!state.dragged&&now-state.heldAt>350?3.2:1;
        const viewStory=external?{...e.story,p:extP,phase:extP>=1?'complete':'work'}:(fixed===null?e.story:{...e.story,p:fixed,phase:fixed>=1?'complete':'work'});
        const previousPhase=extPhase,viewPhase=viewStory.phase;
        if(!external&&fixed===null)advanceStory(e.story,dt,fast);
        extPhase=viewPhase;
        if(e.spaceCrew){
          if(previousPhase==='complete'&&viewPhase==='work')e.spaceCrew=createSpaceCrew();
          advanceSpaceCrew(e.spaceCrew,viewStory,dt,fast);
        }
        if(e.forestGrove){
          if(previousPhase==='complete'&&viewPhase==='work')e.forestGrove=createForestGrove();
          advanceForestGrove(e.forestGrove,viewStory,dt,fast);
        }
        if(e.catHouse){
          if(previousPhase==='complete'&&viewPhase==='work')e.catHouse=createCatHouse();
          advanceCatHouse(e.catHouse,viewStory,dt,fast);
        }
        if(previousPhase==='complete'&&viewPhase==='work')e.targets=createPlayTargets(theme);
        state.burst=Math.max(0,state.burst-dt);
        for(const [id,q] of Object.entries(e.reactions)){q.age+=dt;if(q.age>1.3)delete e.reactions[id];}
        e.drops=e.drops.filter(q=>(q.age+=dt)<1.3);e.ripples=e.ripples.filter(q=>(q.age+=dt)<.8);
        advancePlayTargets(e.targets,dt);
        e.story.celebrate=Math.max(0,e.story.celebrate-dt*1.5);
      }
      const tug=state.held&&state.dragged&&state.pointer?clamp(state.pointer.x-state.downX,-35,35):0;
      // Small substeps keep press/release springs stable on low-frame-rate displays.
      for(let i=0;i<3;i++){
        spring('lift',state.held?3:state.hover?-6:0,200,16,dt/3);
        spring('press',state.held?.055:0,420,19,dt/3);
        spring('tug',tug*.45,160,14,dt/3);spring('tilt',tug*.00065,160,13,dt/3);
      }
      e.motion.shake*=Math.exp(-dt*7.5);
      let p,done;
      if(external){p=extP;if(p<.995)extDone=0;else extDone+=dt;done=p>=1?extDone:0;}
      else{p=fixed===null?e.story.p:fixed;done=p>=1?(fixed===null?e.story.done:state.time%7):0;}
      syncThemeAudio(audioTracker,e,sound,{paused:state.paused||extPaused||still,time:state.time,progress:p,done,phase:external?(p>=1?'complete':'work'):(fixed===null?e.story.phase:p>=1?'complete':'work')});
      const t=still?18:state.time,complete=still&&p>=1?3.2:done;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
      if(reduced){e.motion.shake*=.3;e.motion.lift*=.8;}
      const fadeStart=theme==='cats'?11.3:7.8;
      if(done>fadeStart)ctx.globalAlpha=clamp(1-(done-fadeStart)/.7);
      if(external){ctx.globalAlpha*=smooth(Math.min(1,extClock/.6));}
      else if(fixed===null&&e.story.clock<.6)ctx.globalAlpha*=smooth(e.story.clock/.6);
      let result;
      try{result=renderFrame(ctx,theme,p,t,complete,cw,ch,makeCanvas,state.buffer,state.burst,e);}
      catch(err){root.__themedProgressError=err;raf=requestAnimationFrame(tick);return;}
      state.bounds=result.bounds;ctx.globalAlpha=1;
      const pct=Math.round(p*100);if(pct!==lastAria){canvas.setAttribute('aria-valuenow',String(pct));canvas.dataset.progress=String(pct);lastAria=pct;}
      canvas.dataset.phase=external?(p>=1?'complete':'loading'):(fixed===null?e.story.phase:p>=1?'complete':'loading');canvas.dataset.nudges=String(e.story.nudges);
      canvas.dataset.collect=String(e.story.collect||0);
      canvas.dataset.activeReactions=String(Object.keys(e.reactions).length);
      canvas.dataset.storyEvent=e.story.event===-1?'none':String(e.story.event);
      canvas.dataset.shake=e.motion.shake.toFixed(2);
      const soundState=sound.stats();canvas.dataset.soundState=soundState.muted?'muted':state.paused?'paused':!soundState.unlocked?'locked':soundState.active?'on':'inactive';
      canvas.dataset.soundEvents=String(soundState.events);canvas.dataset.soundVoices=String(soundState.voices||0);
      canvas.dataset.soundContext=soundState.contextState||'uncreated';
      if(!still)raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
    return {reset,stats(){return{fps:state.currentFps,longFrames:state.longFrames};},destroy(){cancelAnimationFrame(raf);observer.disconnect();sound.destroy();removeEventListener('keydown',onKey);
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',release);canvas.removeEventListener('pointercancel',release);canvas.removeEventListener('pointerleave',leave);}};
  }
  const api={W,H,THEMES,STOPS,THEME_CONFIG,cfgOf,setThemeOverride:patchTheme,clearThemeOverride,renderFrame,mount,progressStory,advanceStory,nudgeStory,boostStory,STAGE_LABEL,
    decodeBrandImage,
    BOOST_ACTOR,BOOST_BAR,BOOST_COOLDOWN,COMBO_WINDOW,COMBO_MAX,createSpaceCrew,advanceSpaceCrew,spaceDeliveryX,
    createForestGrove,advanceForestGrove,forestFrontX,forestGrowth,FOREST_TREES,
    createCatHouse,advanceCatHouse,catFrontX,catDeliveryX,furnitureRevealRows,layerFurniture,spaceSkyState,createAudioTracker,syncThemeAudio,
    tapBeat,drawTapPose,PLAY_TOTAL,createPlayTargets,playTargetAt,collectPlayTarget,advancePlayTargets,drawPlayTargets};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ThemedProgress=api;
})(typeof window!=='undefined'?window:this);
