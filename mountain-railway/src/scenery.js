/* Static print layers are drawn on pixel grids once; water, birds and chimney smoke stay live. */
const RailScenery = (() => {
  const width = 800, height = 254;
  // Left- and right-facing facets are painted separately so the evening sun can
  // pick out the opposite face without changing the mountain or forest silhouettes.
  const morning = {
    back:'#d5c3b0', backLight:'#e5c9ad', far:'#aeb2ad', farLight:'#d3bfaa',
    mass:'#8b9094', shade:'#727e89', deep:'#5e7182', face:'#d6ad90',
    rockLight:'#e8bc95', snow:'#ffe3af', snowShade:'#c0afb0', snowDeep:'#95a2b0',
    ridge:'#879a94', ridgeLight:'#aaa994', dale:'#b4b6a6',
    middle:'#557e78', midLight:'#779487', midPine:'#648276',
    pine:'#4a6d63', pineHi:'#70826d', pineDeep:'#385958',
    wood:'#7c5749', wall:'#e4c39a', roof:'#b66b4f', window:'#596f70',
    meadow:'#8d9972', meadowHi:'#b4aa7c', grass:'#b7ac7c', grassShade:'#70806a',
    field:'#99a07d', path:'#d4b993',
    crag:'#596f6c', cragHi:'#899079', cragShade:'#415c5d', cragDark:'#324d50',
    waterFar:'#91ada9', water:'#719994', waterShade:'#557d80', foam:'#d2d6b9',
    spray:'#c1cfc2', ripple:'#b7c9b7', smoke:'#f1ddc5', bird:'#617d7b',
    fore:'#304d49', foreHi:'#5e7060', foreWarm:'#ad9668', needle:'#819478'
  };
  const noon = {
    back:'#b1cbd0', backLight:'#d2ded6', far:'#92b6b8', farLight:'#b4d0c7',
    mass:'#6c938e', shade:'#548286', deep:'#3d6e78', face:'#99b6a4',
    rockLight:'#b2c5ad', snow:'#f6f4d8', snowShade:'#c8ded1', snowDeep:'#9ebfbd',
    ridge:'#76a097', ridgeLight:'#96b7a7', dale:'#a4c4af',
    middle:'#4b7d74', midLight:'#76a185', midPine:'#51836e',
    pine:'#427463', pineHi:'#769268', pineDeep:'#365e52',
    wood:'#795944', wall:'#ecd398', roof:'#af6749', window:'#536a5b',
    meadow:'#80a474', meadowHi:'#b1b77a', grass:'#b7c38a', grassShade:'#778c62',
    field:'#9baa73', path:'#c7be90',
    crag:'#577b6b', cragHi:'#8b9f83', cragShade:'#3d6259', cragDark:'#304f49',
    waterFar:'#87bbb2', water:'#549c99', waterShade:'#387878', foam:'#d4e9d0',
    spray:'#b1d6cb', ripple:'#a8cec3', smoke:'#e7eddb', bird:'#527975',
    fore:'#2c5046', foreHi:'#53735e', foreWarm:'#a59661', needle:'#819974'
  };
  const sunset = {
    fromRight:true,
    back:'#d5a893', backLight:'#dcb69b', far:'#b2949a', farLight:'#ceaa9b',
    mass:'#9b8c92', shade:'#c29581', deep:'#ac8580', face:'#788394',
    rockLight:'#9b9a9d', snow:'#e1c2b5', snowShade:'#ffd2a2', snowDeep:'#b39fa7',
    ridge:'#9a8c92', ridgeLight:'#af9992', dale:'#b7a2a1',
    middle:'#65767a', midLight:'#839087', midPine:'#6d7b78',
    pine:'#496261', pineHi:'#78847a', pineDeep:'#394f55',
    wood:'#674e4b', wall:'#e3bf95', roof:'#b47056', window:'#6e645d',
    meadow:'#899077', meadowHi:'#b4a178', grass:'#bdac87', grassShade:'#767d70',
    field:'#98977f', path:'#c9aa89',
    crag:'#626c71', cragHi:'#958b7f', cragShade:'#4f5963', cragDark:'#3d4a53',
    waterFar:'#bdaca4', water:'#83999a', waterShade:'#5c7480', foam:'#e2c4ab',
    spray:'#c0b5af', ripple:'#c5b4a5', smoke:'#f4ceaf', bird:'#736f79',
    fore:'#344648', foreHi:'#5a6a62', foreWarm:'#9d865f', needle:'#787d67'
  };
  const moonlight = {
    fromRight:true,
    back:'#4c5d7a', backLight:'#586780', far:'#435674', farLight:'#556b83',
    mass:'#364d69', shade:'#465b73', deep:'#3e566e', face:'#2d435c',
    rockLight:'#415a70', snow:'#93a9b8', snowShade:'#748da3', snowDeep:'#5c738b',
    ridge:'#435974', ridgeLight:'#50667f', dale:'#546a7b',
    middle:'#304b5b', midLight:'#3c5965', midPine:'#334c57',
    pine:'#2b434d', pineHi:'#3b535b', pineDeep:'#223942',
    wood:'#3f424a', wall:'#707278', roof:'#60575d', window:'#434c56',
    meadow:'#465b5b', meadowHi:'#63726d', grass:'#687671', grassShade:'#3d5052',
    field:'#52635e', path:'#7a7f77',
    crag:'#3e535c', cragHi:'#5d6c6b', cragShade:'#2b404b', cragDark:'#213540',
    waterFar:'#557482', water:'#3e6270', waterShade:'#2a4b5d', foam:'#859fa7',
    spray:'#698a98', ripple:'#71929d', smoke:'#8c9ba2', bird:'#596d7d',
    fore:'#1b3039', foreHi:'#344c4d', foreWarm:'#5e6558', needle:'#4b5956'
  };
  const lightKeys=[
    {at:0, palette:morning}, {at:.45, palette:noon},
    {at:.75, palette:sunset}, {at:.96, palette:moonlight}
  ];

  function randomStream(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function rect(c, color, x, y, w, h = 1) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Scanline fill keeps even sloping rock faces completely aliased.
  function shape(c, color, points) {
    const ys = points.map(v => v[1]);
    const minY = Math.max(0, Math.ceil(Math.min(...ys)));
    const maxY = Math.min(height, Math.ceil(Math.max(...ys)));
    c.fillStyle = color;
    for (let y = minY; y < maxY; y++) {
      const at = y + .5, crosses = [];
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [x1, y1] = points[j], [x2, y2] = points[i];
        if ((at < y1) !== (at < y2)) crosses.push(x1 + (x2 - x1) * (at - y1) / (y2 - y1));
      }
      crosses.sort((a,b) => a-b);
      for (let j = 1; j < crosses.length; j += 2) {
        const left = Math.ceil(crosses[j-1] - .5);
        c.fillRect(left, y, Math.ceil(crosses[j] - .5) - left, 1);
      }
    }
  }

  function terrainY(points, x) {
    for (let i=1; i<points.length; i++) {
      const [ax, ay] = points[i-1], [bx, by] = points[i];
      if (x <= bx) return ay + (by-ay)*(x-ax)/(bx-ax);
    }
    return points[points.length - 1][1];
  }

  function land(c, color, path) {
    shape(c, color, [...path,[path[path.length-1][0], height],[path[0][0], height]]);
  }

  function textureRidge(points, seed, span, noise) {
    const random = randomStream(seed), result = [points[0]];
    for(let i=1; i<points.length; i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i];
      for(let x=ax+span; x<bx-2; x+=span) {
        result.push([x, Math.round(ay + (by-ay) * (x-ax)/(bx-ax) + (random()-.5)*noise)]);
      }
      result.push(points[i]);
    }
    return result;
  }

  function mountain(c, pointColor, points, seed = 1, step = 5, noise = 3) {
    land(c, pointColor, textureRidge(points,seed,step,noise));
  }

  function pines(c, x, baseline, h, light, dark, fromRight) {
    const y = Math.round(baseline), n = Math.round(h), mid = Math.round(x);
    for(let dy=0; dy<n; dy++) {
      const a=dy/n;
      let skirt;
      if(a<.38) skirt=.47*a;
      else if(a<.60) skirt=.085+.62*(a-.38);
      else if(a<.80) skirt=.13+.70*(a-.60);
      else skirt=.17+.80*(a-.80);
      const l=Math.max(0,Math.round(n*skirt*.87));
      const r=Math.max(0,Math.round(n*skirt));
      rect(c,fromRight?dark:light,mid-l,y-n+dy,l+1);
      if (r) rect(c,fromRight?light:dark,mid+1,y-n+dy,r);
    }
    rect(c,dark,mid,y,1,2);
  }

  function peaks(c,k) {
    mountain(c,k.back,[[0,89],[22,87],[45,69],[59,73],[83,58],[110,79],[127,76],[162,98],[201,81],[228,83],[251,66],[267,73],[289,56],[311,70],[334,55],[372,78],[395,68],[429,85],[457,68],[478,73],[510,56],[549,77],[581,65],[624,89],[664,72],[681,79],[733,55],[751,64],[777,51],[800,55]],91,6,3);
    shape(c,k.backLight,[[32,84],[46,69],[57,74],[59,73],[65,70],[83,58],[74,73],[66,76],[61,81],[53,79],[47,77]]);
    shape(c,k.backLight,[[265,76],[289,56],[307,68],[286,62],[282,69],[277,69],[270,78]]);
    shape(c,k.backLight,[[310,73],[334,55],[343,60],[338,59],[324,70],[320,69]]);
    mountain(c,k.far,[[0,75],[21,73],[53,92],[75,88],[112,109],[148,92],[184,87],[222,107],[256,94],[290,109],[334,88],[347,93],[375,71],[390,80],[411,63],[454,85],[497,62],[538,90],[596,77],[625,93],[658,76],[686,85],[727,64],[772,75],[800,65]],25,4,2.6);
    shape(c,k.farLight,[[329,97],[375,71],[366,84],[359,85],[349,95],[346,93]]);
    shape(c,k.farLight,[[383,84],[411,63],[403,75],[399,75],[397,80]]);
    // The large massif has stratified foothills, arêtes, glaciers and snowfields.
    const outline=[[153,135],[192,127],[213,115],[225,118],[251,99],[262,103],[280,88],[296,95],[324,76],[336,79],[355,66],[370,72],[389,58],[398,65],[410,62],[431,76],[443,71],[457,75],[479,55],[491,55],[510,38],[518,41],[542,21],[554,35],[562,34],[579,52],[587,49],[601,61],[613,68],[627,66],[646,81],[659,74],[678,85],[691,81],[713,91],[734,86],[761,103],[800,96]];
    mountain(c,k.mass,outline,84,4,2.4);
    const facets = [
      [k.face,[[180,137],[251,99],[239,115],[229,119],[224,125]]],
      [k.shade,[[251,99],[262,103],[275,119],[291,131],[255,116],[239,132],[248,114]]],
      [k.face,[[252,130],[280,88],[293,94],[288,96],[276,109],[271,110]]],
      [k.rockLight,[[275,109],[280,88],[287,94],[281,93]]],
      [k.shade,[[281,89],[296,95],[307,97],[326,119],[303,108],[292,113],[286,105]]],
      [k.face,[[280,119],[324,76],[333,79],[319,89],[317,94],[305,100]]],
      [k.face,[[306,118],[355,66],[363,70],[354,76],[347,91],[334,99],[326,110]]],
      [k.shade,[[355,66],[370,72],[378,85],[399,108],[370,92],[362,91],[354,80],[340,102]]],
      [k.face,[[339,121],[365,93],[389,58],[394,68],[387,80],[380,83],[370,99],[361,103]]],
      [k.deep,[[389,58],[398,65],[410,62],[431,76],[438,88],[452,95],[463,111],[426,91],[412,75],[401,79],[392,69],[387,78]]],
      [k.shade,[[421,106],[443,71],[457,75],[449,80],[440,90],[435,90]]],
      [k.face,[[380,122],[433,89],[450,84],[479,55],[488,55],[472,70],[464,85],[451,90],[440,100],[430,99],[415,110]]],
      [k.rockLight,[[429,95],[451,82],[479,55],[486,56],[474,65],[467,77],[460,79],[451,88],[443,89]]],
      [k.face,[[431,128],[471,90],[494,59],[510,38],[518,41],[513,56],[501,67],[491,86],[481,91],[461,116]]],
      [k.rockLight,[[459,108],[479,81],[510,38],[505,54],[498,60],[493,71],[480,86],[475,87]]],
      [k.shade,[[510,38],[518,41],[524,56],[539,67],[545,81],[530,75],[514,59],[504,67],[500,77],[490,86],[502,64]]],
      [k.face,[[465,125],[497,94],[512,69],[521,54],[542,21],[547,34],[538,52],[532,58],[527,75],[514,85],[509,98],[497,104],[485,117]]],
      [k.rockLight,[[513,75],[522,54],[542,21],[542,35],[534,48],[533,54],[527,58],[521,69]]],
      [k.deep,[[542,21],[554,35],[562,34],[580,52],[595,67],[617,84],[630,99],[604,84],[589,78],[574,63],[561,55],[550,41],[544,37],[533,57],[537,43]]],
      [k.shade,[[562,34],[578,51],[587,49],[596,58],[609,73],[622,87],[603,76],[593,66],[583,65],[574,55],[566,47],[561,49]]],
      [k.face,[[554,83],[576,63],[587,49],[594,55],[583,65],[579,72],[573,73],[566,82]]],
      [k.shade,[[623,92],[627,66],[645,80],[660,89],[678,101],[653,92],[636,78]]],
      [k.face,[[633,102],[646,84],[659,74],[675,84],[661,80],[651,92],[645,93]]]
    ];
    for(const [col,points] of facets) shape(c,col,points);
    const snowfields=[
      [[466,69],[479,55],[491,55],[510,38],[518,41],[527,34],[522,42],[517,46],[510,43],[508,51],[504,49],[500,55],[495,56],[491,61],[484,59],[479,61],[477,60]],
      [[513,63],[522,47],[529,34],[542,21],[554,35],[562,34],[579,52],[573,51],[565,43],[560,41],[558,44],[552,39],[548,39],[544,31],[540,34],[538,41],[535,40],[531,49],[527,50],[525,54],[522,52]],
      [[577,60],[587,49],[598,59],[592,57],[588,54],[583,59],[581,58]],
      [[342,82],[355,66],[368,72],[360,72],[356,70],[350,77],[349,76]],
      [[375,74],[389,58],[398,65],[410,62],[421,69],[409,66],[405,69],[399,70],[397,67],[392,68],[389,63],[384,69],[381,69]]
    ];
    for (const pts of snowfields) shape(c,k.snow,pts);
    shape(c,k.snowShade,[[542,21],[554,35],[562,34],[577,50],[566,42],[561,38],[558,41],[550,35],[546,34]]);
    shape(c,k.snowShade,[[510,38],[518,41],[517,45],[511,42],[507,49]]);
    shape(c,k.snowDeep,[[535,49],[538,44],[536,52],[529,61],[525,68],[527,60]]);
    const scree = [
      [507,58,490,82],[497,74,484,91],[472,75,461,84],[540,58,529,79],
      [551,47,566,65],[557,55,575,72],[592,71,609,85],[384,78,372,93],
      [363,79,378,91],[319,91,306,104],[436,93,423,103]
    ];
    for (const [ax,ay,bx,by] of scree) {
      shape(c,k.face,[[ax,ay],[ax+2,ay+2],[bx,by],[bx+2,by-4]]);
    }
  }

  function hills(c,k) {
    const remote=[[0,102],[35,97],[72,111],[98,110],[136,121],[172,116],[208,130],[242,125],[270,133],[309,128],[348,115],[381,119],[414,108],[447,110],[492,93],[531,91],[564,83],[610,98],[638,90],[679,105],[709,95],[746,101],[781,89],[800,90]];
    mountain(c,k.ridge,remote,8,5,2);
    shape(c,k.ridgeLight,[[290,143],[348,115],[379,120],[351,120],[330,128]]);
    shape(c,k.ridgeLight,[[412,127],[459,107],[491,94],[530,91],[512,98],[492,100],[477,109],[457,113]]);
    const valley=[[0,125],[55,124],[143,142],[184,137],[229,152],[272,143],[310,145],[366,134],[407,135],[459,116],[495,118],[533,111],[577,115],[616,102],[644,109],[688,94],[748,108],[800,100]];
    mountain(c,k.dale,valley,33,7,2.5);
    // Light cuts between hills describe the old switchback and the terraces.
    shape(c,k.ridgeLight,[[234,151],[271,144],[311,145],[348,138],[336,143],[316,146],[306,148],[275,147]]);
    shape(c,k.ridgeLight,[[390,143],[454,122],[472,121],[451,126],[435,129],[430,132]]);
    shape(c,k.farLight,[[305,153],[373,139],[417,138],[437,133],[432,136],[418,140],[378,141],[354,147]]);
    // Remnants of mountain pasture walls converge into atmospheric haze.
    shape(c,k.ridgeLight,[[463,128],[483,122],[504,122],[527,117],[545,118],[559,115],[539,122],[521,121],[507,125],[483,125]]);
    shape(c,k.ridgeLight,[[513,134],[535,127],[558,125],[581,119],[571,125],[553,127],[547,130]]);
    shape(c,k.midLight,[[571,131],[601,119],[618,117],[639,112],[658,114],[641,114],[618,121],[604,121],[590,128]]);
    shape(c,k.ridgeLight,[[262,151],[286,149],[310,150],[330,147],[333,147],[312,152],[288,151],[277,153]]);
    shape(c,k.farLight,[[335,154],[362,147],[380,147],[391,143],[386,146],[375,149],[362,149],[344,154]]);
    // Squat copses describe the ground plane at the foot of the massif.
    const copses=[[349,145,13],[371,141,7],[394,140,15],[422,135,11],[442,131,7],[473,131,21],[502,119,11],[551,120,12],[576,117,10]];
    for(const [x,y,w] of copses) {
      rect(c,k.ridgeLight,x,y,w,1); rect(c,k.ridgeLight,x+3,y-1,w*.55,1);
      rect(c,k.ridgeLight,x+5,y-2,Math.max(1,w*.18));
    }
    const leftHill=[[-4,118],[21,116],[41,124],[58,128],[87,125],[111,131],[138,130],[157,138],[180,139],[215,149],[248,150],[278,160],[305,162],[332,172],[369,177],[405,198],[429,207]];
    const rightHill=[[343,207],[367,193],[398,188],[418,176],[444,176],[460,166],[482,163],[504,153],[527,149],[549,142],[568,144],[598,128],[625,129],[647,118],[673,122],[703,111],[720,114],[750,103],[780,105],[802,97]];
    mountain(c,k.midLight,leftHill,99,4,2);
    mountain(c,k.middle,rightHill,30,4,2);
    let rng=randomStream(821);
    for (const side of [leftHill,rightHill]) {
      for(let x=side[0][0]; x < side[side.length-1][0]; x+=2+Math.floor(rng()*3)) {
        const y=terrainY(side,x)+2, h=3+Math.floor(rng()*7);
        pines(c,x,y,h,side===leftHill?k.midLight:k.middle,side===leftHill?k.midPine:k.pine,k.fromRight);
      }
    }
    // The village occupies the brighter left shoulder beyond the track.
    const shelf=[[-2,146],[29,142],[56,146],[74,144],[90,147],[113,145],[141,150],[167,150],[195,155],[213,154],[238,159],[253,158],[279,168],[301,168],[328,179],[355,185],[384,204]];
    mountain(c,k.meadow,shelf,22,5,2);
    shape(c,k.meadowHi,[[0,151],[43,145],[65,147],[88,146],[104,147],[84,150],[62,149],[48,151],[29,151],[0,157]]);
    shape(c,k.meadowHi,[[88,158],[133,152],[171,153],[197,157],[165,155],[142,156],[126,156],[111,160]]);
    shape(c,k.grassShade,[[136,166],[163,160],[204,159],[216,157],[223,159],[203,161],[165,162]]);
    // Footpaths pass between small irregular fields on the village bench.
    const fieldColor=k.field;
    const pathColor=k.path;
    shape(c,fieldColor,[[12,158],[42,152],[59,152],[44,159],[22,161]]);
    shape(c,k.meadowHi,[[58,155],[75,150],[84,151],[71,156]]);
    shape(c,fieldColor,[[106,157],[123,153],[131,153],[118,158]]);
    shape(c,fieldColor,[[82,164],[112,159],[124,160],[107,164],[88,167]]);
    shape(c,k.pineHi,[[16,170],[37,166],[60,165],[45,168],[30,168],[25,170]]);
    shape(c,fieldColor,[[159,171],[177,166],[198,165],[189,168],[170,171]]);
    shape(c,pathColor,[[53,161],[70,156],[90,154],[98,151],[103,150],[97,154],[91,155],[71,157],[59,161],[65,162],[85,163],[84,164],[61,163]]);
    shape(c,fieldColor,[[37,176],[73,169],[88,168],[77,171],[64,171],[52,175]]);
    for(const [x,y,w] of [[52,152,5],[94,159,6],[44,164,6],[72,173,11],[146,157,6],[153,167,9],[186,168,8],[202,171,7],[40,178,5]])rect(c,k.pineHi,x,y,w);
    const hillside=[[467,186],[495,165],[519,164],[546,156],[563,153],[596,144],[614,145],[640,136],[664,138],[693,129],[715,131],[735,120],[767,123],[800,117]];
    mountain(c,k.pine,hillside,17,6,3);
    rng=randomStream(45);
    for(let x=476; x<803; x+=3+Math.floor(rng()*4)) {
      const y=terrainY(hillside,x)+3;
      pines(c,x,y,5+rng()*10,k.pineHi,k.pine,k.fromRight);
    }
    for(let i=0; i<62; i++) {
      const x=rng()*255, y=terrainY(shelf,x)+5+rng()*15;
      if (x>68 && x<176) continue;
      pines(c,x,y,4+rng()*8,k.pineHi,k.pineDeep,k.fromRight);
    }
  }

  function cottage(c,k,x,y,n) {
    const w=n===2?16:10, h=n===2?7:5;
    rect(c,k.wood,x,y-h,w,h);
    rect(c,k.wall,x+1,y-h,w-4,h-1);
    rect(c,k.cragHi,x+w-3,y-h,3,h-1);
    shape(c,k.roof,[[x-2,y-h],[x+2,y-h-4],[x+w-4,y-h-4],[x+w+1,y-h]]);
    rect(c,k.wood,x+w-5,y-h-6,2,4);
    rect(c,k.window,x+2,y-h+2,2,2);
    rect(c,k.wood,x+w-6,y-3,2,3);
  }

  function water(c,k) {
    const ravine=[[283,180],[299,188],[320,188],[336,196],[354,197],[369,201],[398,200],[415,189],[434,190],[450,177],[469,173],[489,173],[506,162]];
    mountain(c,k.crag,ravine,1,6,2);
    shape(c,k.cragHi,[[283,181],[323,190],[337,201],[358,204],[367,211],[337,204],[324,198],[315,197]]);
    shape(c,k.cragShade,[[374,218],[410,197],[426,197],[443,184],[456,182],[473,170],[489,170],[472,180],[462,182],[450,195],[445,211],[415,223]]);
    // Upstream ribbon turns, runs white over the rock sill and empties into a shaded basin.
    shape(c,k.waterFar,[[466,173],[477,172],[469,174],[464,175],[469,176],[460,179],[466,180],[460,183],[453,182],[455,180],[450,180],[459,177],[455,176]]);
    shape(c,k.water,[[453,182],[463,182],[459,191],[458,207],[455,217],[456,222],[445,223],[448,213],[449,201],[451,195]]);
    shape(c,k.foam,[[454,183],[457,183],[454,194],[452,208],[449,215],[450,201],[451,193]]);
    shape(c,k.waterFar,[[459,184],[461,183],[457,204],[457,211],[453,217],[455,206]]);
    shape(c,k.water,[[322,214],[351,210],[375,211],[399,207],[415,211],[433,211],[448,217],[466,217],[492,211],[513,215],[514,254],[287,254]]);
    shape(c,k.waterShade,[[300,218],[351,214],[374,216],[365,219],[348,219],[336,221],[367,221],[394,224],[367,225],[360,227],[304,232]]);
    shape(c,k.waterShade,[[438,232],[473,228],[471,224],[489,219],[511,216],[520,254],[430,254],[454,246],[484,243],[461,241],[482,236]]);
    const stream=[
      [349,213,22],[378,215,24],[411,215,18],[419,218,11],[439,220,24],[446,222,17],
      [349,227,34],[373,230,13],[404,226,20],[422,234,28],[397,240,27],[372,246,45],[324,249,19],[409,248,20]
    ];
    for(const [x,y,w] of stream) rect(c,k.waterFar,x,y,w);
  }

  function cliff(c,k,points, seed) {
    const edge=textureRidge(points,seed,5,2.2);
    land(c,k.crag,edge);
    shape(c,k.cragHi,[...edge,...edge.map(([x,y])=>[x,y+4]).reverse()]);
    shape(c,k.grass,[...edge,...edge.map(([x,y])=>[x,y+2]).reverse()]);
  }

  function near(c,k) {
    const y = x=>Rail.trackY(x);
    const left=[[0,y(0)+2],[75,y(75)+2],[136,y(136)+2],[207,y(207)+2],[250,y(250)+2],[275,y(275)+2],[284,y(284)+2],[290,177],[290,186],[299,191],[295,202],[310,209],[312,218],[327,222],[326,236],[342,243],[342,255]];
    const right=[[452,255],[460,243],[471,238],[472,225],[479,221],[479,208],[488,203],[486,194],[493,188],[491,178],[497,y(497)+2],[530,y(530)+2],[632,y(632)+2],[724,y(724)+2],[800,y(800)+2]];
    cliff(c,k,left,21);
    // The eastern abutment has vertical rock faces below its level track shelf.
    land(c,k.crag,right);
    shape(c,k.cragHi,[...right,...right.map(([x,y])=>[x+1,y+5]).reverse()]);
    shape(c,k.grass,[...right,...right.map(([x,y])=>[x+1,y+2]).reverse()]);
    const strata = [
      [k.cragHi,[[0,171],[43,172],[60,171],[42,178],[21,178],[0,183]]],
      [k.cragShade,[[0,187],[37,182],[72,180],[106,181],[74,186],[50,186],[37,193],[0,200]]],
      [k.cragShade,[[84,178],[115,175],[138,177],[119,180],[105,180],[102,185],[76,186]]],
      [k.cragHi,[[137,171],[178,169],[165,174],[158,175],[156,184],[150,183],[148,196],[145,184],[148,178]]],
      [k.cragShade,[[182,173],[205,170],[207,175],[203,184],[207,190],[201,199],[194,200],[196,187],[190,186],[193,178]]],
      [k.cragDark,[[239,171],[267,171],[274,171],[261,175],[254,177],[250,192],[242,202],[244,186],[238,183]]],
      [k.cragHi,[[273,176],[284,175],[288,187],[285,194],[279,199],[284,184],[279,184]]],
      [k.cragShade,[[261,197],[284,193],[278,201],[271,203],[267,218],[259,225],[260,209],[250,210]]],
      [k.cragDark,[[291,204],[301,209],[304,217],[298,216],[294,227],[292,235],[286,240],[288,225],[286,224]]],
      [k.cragHi,[[305,221],[316,222],[325,231],[316,229],[308,238],[308,228]]],
      [k.cragShade,[[475,239],[490,224],[494,214],[512,206],[539,202],[525,209],[510,213],[503,219],[499,222],[495,232],[490,235],[493,235],[485,244]]],
      [k.cragDark,[[486,212],[500,198],[512,195],[507,202],[502,204],[501,209],[494,211],[489,217]]],
      [k.cragHi,[[496,187],[503,176],[519,167],[542,168],[523,173],[517,176],[510,176],[511,179],[506,182],[505,191],[500,196]]],
      [k.cragShade,[[523,189],[547,175],[560,175],[552,181],[545,181],[542,186],[535,190],[531,197],[521,200]]],
      [k.cragShade,[[557,190],[590,175],[629,171],[617,175],[601,176],[590,183],[581,185],[579,189]]],
      [k.cragHi,[[648,174],[672,169],[696,169],[687,173],[674,173],[666,178]]],
      [k.cragShade,[[679,189],[702,177],[731,172],[759,171],[739,175],[727,175],[721,180],[704,182],[699,186]]]
    ];
    for(const [col,pts] of strata)shape(c,col,pts);
    const leftBank=[[-1,175],[24,173],[41,184],[70,186],[84,192],[107,189],[130,199],[154,197],[174,206],[197,205],[220,211],[252,209],[265,216],[282,218],[296,230],[307,230],[318,243],[330,246],[341,254]];
    const rightBank=[[465,254],[478,246],[496,245],[513,229],[525,228],[543,215],[561,214],[580,204],[603,204],[624,196],[652,199],[672,193],[696,195],[717,186],[745,191],[767,181],[800,181]];
    for (const ridge of [leftBank,rightBank]) {
      land(c,k.pineDeep,textureRidge(ridge,4,4,3));
      let random=randomStream(ridge===leftBank?905:350);
      for(let x=ridge[0][0]; x<ridge[ridge.length-1][0]; x+=4+random()*6) {
        const y=terrainY(ridge,x), allowance=y-Rail.trackY(x)-3;
        const h=Math.min(allowance,4+random()*10);
        if(h>2) pines(c,x,y+1,h,k.pine,k.pineDeep,k.fromRight);
      }
      for(let i=0; i<30; i++) {
        const x=ridge[0][0]+random()*(ridge[ridge.length-1][0]-ridge[0][0]), ground=terrainY(ridge,x), y=ground+5+random()*18;
        rect(c,k.pine,x,y,3+random()*7,1);
      }
    }
  }

  function foreground(c,k) {
    const left=[[-1,226],[12,227],[16,230],[29,229],[45,231],[62,231],[74,236],[90,234],[116,240],[144,237],[158,242],[182,240],[201,244],[219,243],[241,247],[253,246],[270,251],[291,250],[294,254]];
    const right=[[511,254],[528,250],[552,249],[573,243],[592,245],[610,238],[631,238],[649,234],[668,235],[692,228],[705,230],[724,222],[745,224],[760,216],[784,219],[800,215]];
    for(const ridge of [left,right]) {
      land(c,k.fore,textureRidge(ridge,23,4,3));
      const random=randomStream(ridge===left?173:571);
      for(let x=ridge[0][0]; x<ridge[ridge.length-1][0]; x+=8+random()*10) {
        const y=terrainY(ridge,x);
        pines(c,x,y+1,5+random()*13,k.foreHi,k.fore,k.fromRight);
      }
    }
    const trees=[[2,253,43],[18,247,31],[35,249,21],[76,252,18],[123,251,13],[621,254,12],[668,252,14],[717,250,20],[752,245,18],[779,242,30],[798,247,42]];
    for(const [x,y,h] of trees) {
      pines(c,x,y,h,k.fore,k.fore,k.fromRight);
      for(let step=.3;step<.87;step+=.17) rect(c,k.foreHi,x+h*(k.fromRight ? .07 : -.17)*step,y-h+h*step,Math.max(1,h*.11*step));
    }
    // Warm blades at the near edge break up the dark ink.
    for(const [x,y] of [[22,250],[47,244],[84,251],[164,250],[227,253],[638,247],[688,244],[740,235],[770,232]]) {
      rect(c,k.foreWarm,x,y,1,3); rect(c,k.foreWarm,x-2,y+1,2);
      rect(c,k.needle,x+3,y,2); rect(c,k.needle,x+5,y-1,1);
    }
  }

  function makeLayer(palette, fg) {
    const canvas = document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const c=canvas.getContext('2d');
    if(fg) {foreground(c,palette);return canvas;}
    peaks(c,palette);
    hills(c,palette);
    if(palette===morning) {
      // Pale air pools in the hollow at first light; hills in front cut cleanly across it.
      c.save();c.globalAlpha=.19;
      shape(c,'#f4dcc4',[[122,146],[171,141],[205,143],[250,138],[283,138],[330,130],[358,128],[324,134],[291,140],[262,141],[216,147],[172,145]]);
      shape(c,'#ebdace',[[226,155],[263,150],[297,150],[347,142],[387,138],[367,144],[323,150],[286,154],[251,156]]);
      c.restore();
    }
    cottage(c,palette,88,148,1);
    cottage(c,palette,102,148,2);
    cottage(c,palette,125,151,1);
    cottage(c,palette,139,151,1);
    // A tiny alpine chapel forms an identifiable landmark at the valley village.
    rect(c,palette.wall,72,139,5,8);
    rect(c,palette.wood,75,138,2,9);
    shape(c,palette.roof,[[71,139],[74,130],[78,139]]);
    rect(c,palette.window,74,140,1,2);
    const cluster=[[8,151,15],[25,149,13],[46,150,15],[58,150,10],[159,155,10],[177,158,12],[190,159,8],[229,163,12],[244,164,17],[256,169,12],[261,171,9],[576,145,15],[594,146,20],[612,143,14],[645,140,13],[662,138,15]];
    for(const [x,y,h] of cluster) pines(c,x,y,h,palette.pineHi,palette.pineDeep,palette.fromRight);
    water(c,palette);
    near(c,palette);
    return canvas;
  }

  function keyIndex(p) {
    let i=0;
    while(i<lightKeys.length-2 && p>=lightKeys[i+1].at) i++;
    return i;
  }
  function print(c,layer,i,amount) {
    const first=lightKeys[i], next=lightKeys[i+1], foregroundOnly=layer==='front';
    if(amount<1) {
      first[layer] ||= makeLayer(first.palette,foregroundOnly);
      c.drawImage(first[layer],0,0);
    }
    if(amount>0) {
      next[layer] ||= makeLayer(next.palette,foregroundOnly);
      c.save();
      // The lower layer is fully opaque inside the exact same skyline at every hour.
      c.globalAlpha=amount;
      c.drawImage(next[layer],0,0);
      c.restore();
    }
  }

  function mixSwatches(a,b,steps=48) {
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const start=rgb(a), finish=rgb(b);
    return Array.from({length:steps+1},(_,i)=>
      'rgb('+start.map((v,ch)=>Math.round(v+(finish[ch]-v)*i/steps)).join(',')+')');
  }
  const movingColors=lightKeys.slice(0,-1).map(({palette},i)=>{
    const ramp={};
    for(const name of ['spray','foam','ripple','smoke','bird']) {
      ramp[name]=mixSwatches(palette[name],lightKeys[i+1].palette[name]);
    }
    return ramp;
  });
  function cascade(c,t,colors,level) {
    for(let i=0; i<8; i++) {
      const frac=(t*.58+i*.134)%1;
      const x=453+((i*7)%6)-frac*6;
      if(frac>.05 && frac<.92)rect(c,i%3?colors.spray[level]:colors.foam[level],x,184+frac*34,1,i%2?3:2);
    }
    for(let i=0;i<7;i++){
      const a=t*1.8+i*1.6, w=Math.round(3+2*Math.sin(a));
      rect(c,colors.ripple[level],438+(i*13%24)+Math.round(Math.sin(a*.51)*2),219+i%4,w);
    }
  }

  const windows=[
    [141,148,2,2], [127,148,2,2], [104,143,2,2], [90,145,2,2], [74,140,1,3]
  ];
  function answerLights(c,end) {
    for(let i=0;i<windows.length;i++) {
      const elapsed=end-7.2-i*.58;
      if(elapsed<0)break;
      const [x,y,w,h]=windows[i], level=Math.min(1,(elapsed+.03)/.28);
      const glint=Math.max(0,1-Math.abs(elapsed-.27)/.27);
      c.save();
      // Pixel-sized patches on the lintel, sill and doorway suggest lamplight.
      c.globalAlpha=.62*level;
      rect(c,'#ba7244',x-2,y-1,w+4,h+2);
      c.globalAlpha=level;
      rect(c,'#f0a65d',x-1,y,w+2,h);
      rect(c,'#ffda86',x,y-1,w,h+1);
      rect(c,'#fff0bf',x,y,w,1);
      rect(c,'#e5ac6a',x-1,y+h,w+2,1);
      if(glint>.1) {
        c.globalAlpha=glint*.85;
        rect(c,'#fff1b3',x-3,y,2);
        rect(c,'#ffdfa0',x+w+1,y,2);
        rect(c,'#fff1b3',x,y-3,1,2);
      }
      c.restore();
    }
  }

  function life(c,t,colors,level) {
    // Smoke curls dissolve inside the frame, in contrast to the sharp distant ridges.
    for(let i=0;i<4;i++){
      const a=(t*.18+i*.25)%1;
      c.save();c.globalAlpha=.46*Math.sin(a*Math.PI);
      rect(c,colors.smoke[level],112+a*12+Math.sin(a*5)*1.5,135-a*17,2+a*3,2);
      c.restore();
    }
    for(let i=0;i<4;i++){
      const x=((t*6+305+i*10)%915)-55, y=60+Math.sin(t*.37+i*.55)*2+Math.abs(i-1.5)*3;
      const wing=Math.sin(t*4.2-i*.75)>.22?-1:0;
      rect(c,colors.bird[level],x,y,1);rect(c,colors.bird[level],x-2,y+wing,2);rect(c,colors.bird[level],x+1,y+wing,2);
    }
  }

  return {
    draw(ctx,s) {
      const i=keyIndex(s.p), amount=Rail.smooth(lightKeys[i].at,lightKeys[i+1].at,s.p);
      RailSky.draw(ctx,s);
      print(ctx,'terrain',i,amount);
      const colors=movingColors[i], level=Math.round(amount*48);
      cascade(ctx,s.t,colors,level);life(ctx,s.t,colors,level);
      if(s.end>=7.2)answerLights(ctx,s.end);
    },
    front(ctx,s) {
      const i=keyIndex(s.p);
      print(ctx,'front',i,Rail.smooth(lightKeys[i].at,lightKeys[i+1].at,s.p));
    }
  };
})();
