#!/usr/bin/env python3
"""Rebuild the four standalone previews; third-party reference stays untouched."""
# -*- coding: utf-8 -*-
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
audio_engine = (ROOT / 'src/theme-audio.js').read_text(encoding='utf-8')
engine = (ROOT / 'src/progress-themes.js').read_text(encoding='utf-8')
assert '</script' not in audio_engine.lower()
assert '</script' not in engine.lower()
themes = {
    'space': ('太空补给站', '#0d1727'),
    'forest': ('森林生长', '#e6ebe0'),
    'cats': ('猫咪搬家', '#eee2d8'),
    'ocean': ('深海巡航', '#0e3a52'),
    'desert': ('沙漠驼队', '#c98f52'),
}

def build(title, selected, background, overview=False):
    canvases = '\n'.join(f'<canvas data-theme="{key}" aria-label="{themes[key][0]}"></canvas>' for key in selected)
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="{background}">
<title>{title} · 本地预览</title>
<link rel="icon" href="data:,">
<style>
*{{box-sizing:border-box;-webkit-tap-highlight-color:transparent}}
html{{min-height:100%;background:{background}}}
body{{margin:0;min-height:100vh;min-height:100svh;display:flex;align-items:center;justify-content:center;background:{background};overflow:{'auto' if overview else 'hidden'};-webkit-user-select:none;user-select:none}}
main{{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:{'8px' if overview else '0'};padding:{'20px 0' if overview else '0'}}}
canvas{{display:block;width:min(96vw,1200px);height:clamp(150px,34vw,390px);max-height:calc(100vh - 24px);max-height:calc(100svh - 24px);touch-action:none;outline:0}}
body.overview canvas{{width:min(94vw,1100px);height:clamp(145px,28vh,290px);height:clamp(145px,28svh,290px);max-height:none}}
@media(max-width:600px){{body.overview main{{gap:0;padding:12px 0}}body.overview canvas{{height:clamp(145px,26vh,230px);height:clamp(145px,26svh,230px)}}}}
</style>
</head>
<body class="{'overview' if overview else 'single'}">
<main aria-label="{title}">{canvases}</main>
<script>
{audio_engine}
{engine}
document.querySelectorAll('canvas[data-theme]').forEach(canvas=>ThemedProgress.mount(canvas,canvas.dataset.theme));
</script>
</body>
</html>'''

OUTPUT = ROOT / 'demos'
OUTPUT.mkdir(exist_ok=True)
filenames = {'space': 'space-station.html', 'forest': 'forest-growth.html', 'cats': 'cat-moving.html', 'ocean': 'ocean.html', 'desert': 'desert.html'}
for key, (title, background) in themes.items():
    path = OUTPUT / filenames[key]
    path.write_text(build(title, [key], background), encoding='utf-8')
    print(path.relative_to(ROOT))
path = OUTPUT / 'themes-overview.html'
path.write_text(build('同源主题一起预览', list(themes), '#eae6de', True), encoding='utf-8')
print(path.relative_to(ROOT))


def build_workshop():
    """Offline one-page workshop: pick a theme, tune frame/background/pacing,
    preview live through the setThemeOverride runtime entry. Engine/audio inlined."""
    frame_inputs = '\n'.join(
        f'<label>边框{i + 1}<input id="f{i}" type="color"></label>' for i in range(4))
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#eae6de">
<title>加载器工坊 · 本地预览</title>
<link rel="icon" href="data:,">
<style>
*{{box-sizing:border-box;-webkit-tap-highlight-color:transparent}}
html,body{{margin:0;min-height:100%;background:#eae6de;color:#3e463c;font:15px/1.6 system-ui,-apple-system,"PingFang SC",sans-serif}}
.wrap{{display:grid;grid-template-columns:300px 1fr;gap:16px;max-width:1280px;margin:auto;padding:20px}}
aside{{background:#fbf8ef;border:1px solid #d1d1bf;border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:16px;align-self:start}}
h1{{margin:0;font-size:19px}}
.sub{{color:#6e7468;font-size:13px;margin:-8px 0 0}}
.group{{display:flex;flex-direction:column;gap:8px}}
.themes{{display:flex;flex-wrap:wrap;gap:8px}}
.theme-btn{{border:1px solid #c9c9b6;background:#fffdf6;border-radius:10px;padding:8px 12px;cursor:pointer;color:#3e463c}}
.theme-btn.active{{background:#74826d;color:#fff;border-color:#74826d}}
label{{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px}}
label input[type=color]{{width:46px;height:30px;border:1px solid #c9c9b6;border-radius:8px;background:none;padding:2px}}
label input[type=number]{{width:110px;border:1px solid #c9c9b6;border-radius:8px;padding:6px 8px;font:inherit}}
.frames{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}
.frames label{{justify-content:flex-start}}
fieldset{{border:1px solid #d1d1bf;border-radius:10px;margin:0;padding:10px}}
legend{{font-size:13px;color:#6e7468;padding:0 4px}}
#reset{{border:1px solid #74826d;background:#74826d;color:#fff;border-radius:10px;padding:10px;cursor:pointer;font:inherit}}
.stage{{display:flex;align-items:center;justify-content:center;min-height:60vh}}
canvas{{display:block;width:100%;max-width:960px;height:clamp(220px,52vh,520px);touch-action:none;outline:0}}
@media(max-width:760px){{.wrap{{grid-template-columns:1fr;padding:12px}}aside{{align-self:stretch}}}}
</style>
</head>
<body>
<div class="wrap">
<aside>
  <div><h1>加载器工坊</h1><p class="sub">选主题、调配色与节奏，右侧实时预览；改动只保存在本页会话内。</p></div>
  <div class="group"><div class="sub">主题</div><div id="themes" class="themes"></div></div>
  <div class="group">
    <label>背景色 <input id="bg" type="color"></label>
    <fieldset><legend>边框四色</legend><div class="frames">{frame_inputs}</div></fieldset>
    <label>时长（秒） <input id="dur" type="number" min="1" step="0.5"></label>
    <label>完成停点 <input id="stop" type="number" min="0" max="1" step="0.01"></label>
    <label>速度倍率 <input id="speed" type="number" min="0.1" step="0.1"></label>
  </div>
  <button id="reset" type="button">恢复默认</button>
</aside>
<main class="stage"><canvas id="preview" aria-label="加载器实时预览"></canvas></main>
</div>
<script>
__AUDIO__
__ENGINE__
(function () {{
  const P = ThemedProgress;
  const keys = Object.keys(P.THEME_CONFIG);
  let current = keys[0];
  let instance = null;
  const $ = id => document.getElementById(id);
  const canvas = $('preview');

  function fillControls(theme) {{
    const c = P.cfgOf(theme);
    $('bg').value = c.background;
    c.frame.forEach((col, i) => {{ $('f' + i).value = col; }});
    $('dur').value = c.duration;
    $('stop').value = c.stop;
    $('speed').value = c.speed;
  }}

  function collectPatch() {{
    return {{
      background: $('bg').value,
      frame: [$('f0').value, $('f1').value, $('f2').value, $('f3').value],
      duration: Number($('dur').value),
      stop: Number($('stop').value),
      speed: Number($('speed').value)
    }};
  }}

  function restart() {{
    if (instance && instance.destroy) instance.destroy();
    instance = P.mount(canvas, current);
  }}

  function apply() {{
    P.setThemeOverride(current, collectPatch());
    restart();
  }}

  const wrap = $('themes');
  keys.forEach(key => {{
    const b = document.createElement('button');
    b.type = 'button';
    b.classList.add('theme-btn');
    b.dataset.theme = key;
    if (key === current) b.classList.add('active');
    b.textContent = P.cfgOf(key).name;
    b.onclick = () => {{
      current = key;
      wrap.querySelectorAll('.theme-btn').forEach(x => x.classList.toggle('active', x === b));
      fillControls(key);
      restart();
    }};
    wrap.appendChild(b);
  }});

  ['bg', 'f0', 'f1', 'f2', 'f3'].forEach(id => $(id).addEventListener('change', apply));
  ['dur', 'stop', 'speed'].forEach(id => $(id).addEventListener('change', apply));
  $('reset').onclick = () => {{ P.clearThemeOverride(current); fillControls(current); restart(); }};

  fillControls(current);
  restart();
}})();
</script>
</body>
</html>'''

workshop = build_workshop().replace('__AUDIO__', audio_engine).replace('__ENGINE__', engine)
(OUTPUT / 'workshop-preview.html').write_text(workshop, encoding='utf-8')
print((OUTPUT / 'workshop-preview.html').relative_to(ROOT))
