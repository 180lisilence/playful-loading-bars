// Run with Node.js. No dependencies or browser required.
const assert=require('node:assert/strict');
const {THEMES,STOPS,THEME_CONFIG,cfgOf,setThemeOverride,clearThemeOverride}=require('./progress-themes.js');

const baseline={...THEME_CONFIG.space};

// Baseline tables agree with the source config.
for(const key of Object.keys(THEME_CONFIG)){
  assert.equal(THEMES[key].background,THEME_CONFIG[key].background,key+' baseline background');
  assert.equal(THEMES[key].duration,THEME_CONFIG[key].duration,key+' baseline duration');
  assert.equal(STOPS[key],THEME_CONFIG[key].stop,key+' baseline stop');
}

// Legal patch lands on the derived tables and leaves the baseline config untouched.
assert.equal(setThemeOverride('space',{
  background:'#111111',duration:40,stop:.8,speed:2,
  frame:['#a','#b','#c','#d'],shadow:'rgba(1,2,3,.4)',name:'定制太空',
  brandName:'我的品牌',tagline:'慢慢来',logo:'data:,x'
}),true);
assert.equal(THEMES.space.background,'#111111','patched background reflects into THEMES');
assert.equal(THEMES.space.duration,40,'patched duration reflects into THEMES');
assert.equal(THEMES.space.name,'定制太空','patched name reflects into THEMES');
assert.deepEqual(THEMES.space.frame,['#a','#b','#c','#d'],'patched frame reflects into THEMES');
assert.equal(STOPS.space,.8,'patched stop reflects into STOPS');
assert.equal(cfgOf('space').speed,2,'patched speed resolves via cfgOf');
assert.equal(cfgOf('space').brandName,'我的品牌','patched brandName resolves via cfgOf');
assert.equal(cfgOf('space').tagline,'慢慢来','patched tagline resolves via cfgOf');
assert.equal(cfgOf('space').logo,'data:,x','patched logo resolves via cfgOf');
assert.equal(THEME_CONFIG.space.background,baseline.background,'baseline config is not mutated');
assert.equal(THEME_CONFIG.space.duration,baseline.duration,'baseline duration is not mutated');

// Invalid values are rejected and do not clobber previously accepted ones.
setThemeOverride('space',{frame:['#x','#y','#z'],duration:-5,stop:1.5,speed:0,background:123,brandName:123,tagline:[]});
assert.deepEqual(THEMES.space.frame,['#a','#b','#c','#d'],'bad frame length is ignored');
assert.equal(THEMES.space.duration,40,'non-positive duration is ignored');
assert.equal(STOPS.space,.8,'out-of-range stop is ignored');
assert.equal(cfgOf('space').speed,2,'non-positive speed is ignored');
assert.equal(THEMES.space.background,'#111111','non-string background is ignored');
assert.equal(cfgOf('space').brandName,'我的品牌','non-string brandName is ignored');
assert.equal(cfgOf('space').tagline,'慢慢来','non-string tagline is ignored');

// Unknown theme rejects the patch.
assert.equal(setThemeOverride('nope',{background:'#000000'}),false);
assert.equal(clearThemeOverride('nope'),false);

// Clear restores every derived field to the baseline.
assert.equal(clearThemeOverride('space'),true);
assert.equal(THEMES.space.background,baseline.background,'cleared background restores');
assert.equal(THEMES.space.duration,baseline.duration,'cleared duration restores');
assert.equal(THEMES.space.name,baseline.name,'cleared name restores');
assert.deepEqual(THEMES.space.frame,baseline.frame,'cleared frame restores');
assert.equal(STOPS.space,baseline.stop,'cleared stop restores');
assert.equal(cfgOf('space').speed,baseline.speed,'cleared speed restores');
assert.equal(cfgOf('space').brandName,baseline.brandName,'cleared brandName restores');
assert.equal(cfgOf('space').tagline,baseline.tagline,'cleared tagline restores');
assert.equal(cfgOf('space').logo,baseline.logo,'cleared logo restores');

console.log('Theme override passed: legal patches reflect into THEMES/STOPS, invalid values are ignored, baseline stays intact, clear restores defaults.');
