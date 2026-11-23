// Pixel sky behind the transparent mountain silhouettes. The train and the sun share a clock.
const RailSky = (() => {
  const {clamp,smooth}=Rail;
  const width=800,height=254;
  // The samples occupy the visible band from zenith down to the mountain passes.
  const hours=[
    {at:0,    sky:['#a59fb7','#dbabb5','#f7c5ae','#ffdbac','#ffdeb2'], cloud:'#f5d6c0',edge:'#ffe9c7'},
    {at:.19,  sky:['#a5bbc9','#c6d1ca','#e4dfc1','#f3e6c3','#f1e1c5'], cloud:'#e8e0c9',edge:'#fff0d3'},
    {at:.44,  sky:['#69afc9','#91c9d6','#b8dce0','#d7e9df','#e6ecdc'], cloud:'#e1edef',edge:'#fff7df'},
    {at:.63,  sky:['#83b4c5','#b1c9ca','#d5d7bf','#eee1b7','#f2deaf'], cloud:'#e3ddd0',edge:'#fff0cc'},
    {at:.79,  sky:['#8e8fae','#c595aa','#f0ad91','#ffcf94','#f7ce9d'], cloud:'#ca9696',edge:'#ffd4a6'},
    {at:.86,  sky:['#525a81','#887b9a','#c1959f','#e9afa2','#e7baaa'], cloud:'#897e97',edge:'#e7b9b1'},
    {at:.94,  sky:['#18243e','#243551','#364761','#4b586c','#5e6875'], cloud:'#3a4862',edge:'#535c72'}
  ];
  const sampleRows=[0,28,61,96,height];
  const skyPlates=[];
  function plate(i) {
    if(skyPlates[i])return skyPlates[i];
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const g=canvas.getContext('2d'),gradient=g.createLinearGradient(0,0,0,height);
    sampleRows.forEach((y,j)=>gradient.addColorStop(y/height,hours[i].sky[j]));
    g.fillStyle=gradient;g.fillRect(0,0,width,height);
    skyPlates[i]=canvas;
    return canvas;
  }
  function sunAt(progress) {
    const p=clamp(progress), apex=.44, a=(p-apex)/apex;
    return {
      x:48+704*Math.sin(Math.PI*.5*p),
      y:17+(p<apex?51:66)*a*a,
      r:12+5*Math.min(1,a*a)
    };
  }
  function nightAt(p) {return smooth(.765,.94,p);}

  function mixInk(a,b,t) {
    const x=parseInt(a.slice(1),16), y=parseInt(b.slice(1),16);
    const channel=shift=>Math.round(((x>>>shift)&255)*(1-t)+((y>>>shift)&255)*t);
    return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')';
  }
  const glows=new Map();
  function glow(color) {
    if(glows.has(color))return glows.get(color);
    const canvas=document.createElement('canvas'),radius=56;
    canvas.width=canvas.height=2*radius+1;
    const g=canvas.getContext('2d'),halo=g.createRadialGradient(radius,radius,8,radius,radius,radius);
    halo.addColorStop(0,'rgba('+color+',.66)');
    halo.addColorStop(.39,'rgba('+color+',.28)');
    halo.addColorStop(1,'rgba('+color+',0)');
    g.fillStyle=halo;g.fillRect(0,0,canvas.width,canvas.height);
    glows.set(color,canvas);return canvas;
  }
  function disc(g,x,y,r,ink) {
    g.fillStyle=ink;
    for(let dy=-r;dy<=r;dy++) {
      const w=Math.floor(Math.sqrt(r*r-dy*dy));
      g.fillRect(x-w,y+dy,2*w+1,1);
    }
  }
  function sunlight(g,p) {
    // From here on the entire sun is behind the western ridge, including the upper limb.
    if(p>=.895)return;
    const pos=sunAt(p), x=Math.round(pos.x), y=Math.round(pos.y), r=Math.round(pos.r);
    const warm=p<.44?1-smooth(.04,.36,p):smooth(.54,.79,p);
    const sunset=smooth(.60,.84,p);
    g.globalAlpha=.28*(1-warm)*(1-smooth(.83,.895,p));
    g.drawImage(glow('255,250,202'),x-56,y-56);
    g.globalAlpha=.9*warm*(1-smooth(.83,.895,p));
    g.drawImage(glow('255,192,109'),x-56,y-56);
    g.globalAlpha=1;
    const face=mixInk('#fff6cf',p<.44?'#ffcd88':'#ffa36d',warm);
    const rim=mixInk('#e9eee0',p<.44?'#f6ba82':'#e38e6e',warm);
    disc(g,x,y,r,rim);disc(g,x,y-1,r-1,face);
    // A warmer lower limb and a few narrow bands through the low-altitude haze.
    if(warm>.22) {
      g.globalAlpha=warm*.65;
      g.fillStyle=mixInk('#f6b87f','#eb956e',sunset);
      for(let dy=Math.floor(r*.43);dy<r;dy++){
        const w=Math.floor(Math.sqrt((r-1)*(r-1)-dy*dy));
        if(w>0)g.fillRect(x-w,y+dy,2*w+1,1);
      }
      g.fillStyle=mixInk('#fbd5b1','#f5baa2',sunset);
      g.fillRect(x-1,y+Math.round(r*.48),Math.round(r*.86),1);
      g.fillRect(x-Math.round(r*.83),y+Math.round(r*.62),Math.round(r*.74),1);
      g.globalAlpha=1;
    }
  }

  // Open asymmetric crescent. The unlit part is transparent and keeps the surrounding sky colour.
  function moonlight(g,p) {
    const visible=smooth(.855,.96,p);
    if(!visible)return;
    const x=Math.round(777-7*visible),y=Math.round(57-32*visible),r=9;
    g.globalAlpha=.22*visible;
    g.drawImage(glow('159,202,223'),x-23,y-23,47,47);
    g.globalAlpha=visible;
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      const d=dx*dx+dy*dy,shadow=(dx-4)*(dx-4)+(dy+3)*(dy+3);
      if(d>r*r||shadow<r*r)continue;
      g.fillStyle=d>59?'#b9cee0':dy>4?'#dce3d8':'#f5e9c8';
      g.fillRect(x+dx,y+dy,1,1);
    }
    g.globalAlpha=1;
  }
  const stars=(()=>{
    let seed=39227;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return Array.from({length:70},()=>({x:Math.round(rand()*798),y:3+Math.round(rand()*84),n:rand()}));
  })();
  function starlight(g,p) {
    const dark=nightAt(p);
    if(dark<=0)return;
    for(const star of stars){
      const alpha=smooth(.15+.56*star.n,.92,dark)*(.30+.58*star.n);
      if(alpha<.015)continue;
      g.globalAlpha=alpha;g.fillStyle=star.n>.80?'#f5e7c1':'#cad9e0';
      g.fillRect(star.x,star.y,star.n>.94?2:1,1);
      if(star.n>.973){g.globalAlpha=alpha*.5;g.fillRect(star.x,star.y-1,1,3);}
    }
    g.globalAlpha=1;
  }

  const wisps=[[18,38,30,.36],[153,44,44,.22],[251,24,57,.39],[324,47,22,.24],
    [436,39,35,.29],[584,24,47,.40],[677,52,58,.27],[754,16,19,.48]];
  function cloudBand(g,s,body,brim) {
    const drift=s.reduced?8*s.p:16*s.p+2*Math.sin(s.t*.075);
    const opacity=1-.56*nightAt(s.p);
    for(const [base,y,w,k] of wisps) {
      const x=base+Math.round(drift*(.4+k));
      g.globalAlpha=.80*opacity;g.fillStyle=body;
      g.fillRect(x,y,w,1);g.fillRect(x+Math.round(w*.13),y-1,Math.round(w*.74),1);
      g.fillRect(x+Math.round(w*.3),y-2,Math.round(w*.4),1);
      g.fillRect(x+Math.round(w*.79),y+2,Math.round(w*.32),1);
      g.globalAlpha=.82*opacity;g.fillStyle=brim;
      g.fillRect(x+Math.round(w*.06),y+1,Math.round(w*.63),1);
      g.fillRect(x+Math.round(w*.42),y-3,Math.round(w*.19),1);
    }
    g.globalAlpha=1;
  }
  function draw(ctx,s) {
    const p=clamp(s.p);
    let i=0;while(i<hours.length-2 && p>hours[i+1].at)i++;
    const a=hours[i],b=hours[i+1],blend=smooth(a.at,b.at,p);
    ctx.save();
    ctx.drawImage(plate(i),0,0);
    if(blend>0){ctx.globalAlpha=blend;ctx.drawImage(plate(i+1),0,0);ctx.globalAlpha=1;}
    starlight(ctx,p);sunlight(ctx,p);moonlight(ctx,p);
    cloudBand(ctx,s,mixInk(a.cloud,b.cloud,blend),mixInk(a.edge,b.edge,blend));
    ctx.restore();
  }
  return {draw,sunAt,nightAt};
})();
