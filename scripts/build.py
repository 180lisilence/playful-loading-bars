#!/usr/bin/env python3
"""Rebuild the four standalone previews; third-party reference stays untouched."""
# -*- coding: utf-8 -*-
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
audio_engine = (ROOT / 'src/theme-audio.js').read_text(encoding='utf-8')
engine = (ROOT / 'src/progress-themes.js').read_text(encoding='utf-8')
gif_encoder = (ROOT / 'src/gif-encoder.js').read_text(encoding='utf-8')
assert '</script' not in audio_engine.lower()
assert '</script' not in engine.lower()
assert '</script' not in gif_encoder.lower()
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
label input[type=text]{{flex:1;border:1px solid #c9c9b6;border-radius:8px;padding:6px 8px;font:inherit}}
.brand{{text-align:center;display:flex;flex-direction:column;gap:4px;margin-bottom:10px}}
.brand-name{{font-size:18px;font-weight:700}}
.tagline{{font-size:13px;color:#6e7468}}
textarea#embedOut{{width:100%;border:1px solid #c9c9b6;border-radius:8px;padding:8px;font:12px/1.5 ui-monospace,monospace;resize:vertical}}
.frames{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}
.frames label{{justify-content:flex-start}}
fieldset{{border:1px solid #d1d1bf;border-radius:10px;margin:0;padding:10px}}
legend{{font-size:13px;color:#6e7468;padding:0 4px}}
#reset{{border:1px solid #74826d;background:#74826d;color:#fff;border-radius:10px;padding:10px;cursor:pointer;font:inherit}}
.export{{display:flex;flex-direction:column;gap:8px}}
.export button{{border:1px solid #c9c9b6;background:#fffdf6;border-radius:10px;padding:9px 12px;cursor:pointer;font:inherit;color:#3e463c}}
.export button.primary{{border-color:#74826d;background:#74826d;color:#fff}}
.tip{{font-size:12px;color:#6e7468}}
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
    <label>品牌名 <input id="brandName" type="text" maxlength="16" placeholder="可选"></label>
    <label>标语 <input id="tagline" type="text" maxlength="24" placeholder="可选"></label>
  </div>
  <button id="reset" type="button">恢复默认</button>
  <div class="export">
    <button id="png-frame" type="button" class="primary">下载当前帧 PNG</button>
    <button id="sheet" type="button">导出 12 帧序列拼图</button>
    <button id="gif" type="button">导出 12 帧 GIF</button>
    <div class="tip">GIF 为本地离线编码；APNG / WebP / 序列帧打包待后续编码器接入。</div>
    <button id="embed" type="button">复制嵌入片段</button>
    <button id="share" type="button">分享 / 复制链接</button>
    <textarea id="embedOut" readonly rows="6" spellcheck="false"></textarea>
  </div>
</aside>
<main class="stage"><div class="brand"><div id="brandNameOut" class="brand-name"></div><div id="taglineOut" class="tagline"></div></div><canvas id="preview" aria-label="加载器实时预览"></canvas></main>
</div>
<script>
__AUDIO__
__ENGINE__
__GIF__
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
    $('brandName').value = c.brandName || '';
    $('tagline').value = c.tagline || '';
    renderBrand();
  }}

  function renderBrand() {{
    $('brandNameOut').textContent = $('brandName').value.trim();
    $('taglineOut').textContent = $('tagline').value.trim();
  }}

  function collectPatch() {{
    return {{
      background: $('bg').value,
      frame: [$('f0').value, $('f1').value, $('f2').value, $('f3').value],
      duration: Number($('dur').value),
      stop: Number($('stop').value),
      speed: Number($('speed').value),
      brandName: $('brandName').value.trim(),
      tagline: $('tagline').value.trim()
    }};
  }}

  function restart() {{
    if (instance && instance.destroy) instance.destroy();
    instance = P.mount(canvas, current);
  }}

  function apply() {{
    P.setThemeOverride(current, collectPatch());
    renderBrand();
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
  ['brandName', 'tagline'].forEach(id => {{ $(id).addEventListener('input', renderBrand); $(id).addEventListener('change', apply); }});
  function downloadUrl(url, name) {{
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }}

  function offscreenFrame(theme, p, t) {{
    const out = document.createElement('canvas');
    out.width = P.W; out.height = P.H;
    const octx = out.getContext('2d');
    const makeCanvas = (w, h) => {{ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }};
    const buf = makeCanvas(P.W, P.H);
    P.renderFrame(octx, theme, p, t, 0, P.W, P.H, makeCanvas, buf, 0, null);
    return out;
  }}

  function exportSheet() {{
    const cfg = P.cfgOf(current);
    const N = 12, cols = 4, rows = 3, scale = 0.5;
    const fw = Math.round(P.W * scale), fh = Math.round(P.H * scale);
    const sheet = document.createElement('canvas');
    sheet.width = cols * fw; sheet.height = rows * fh;
    const sctx = sheet.getContext('2d');
    sctx.fillStyle = cfg.background; sctx.fillRect(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      const f = offscreenFrame(current, p, t);
      sctx.drawImage(f, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
    }}
    downloadUrl(sheet.toDataURL('image/png'), `loadingbars-${{current}}-sheet.png`);
  }}

  function exportGif() {{
    const cfg = P.cfgOf(current);
    const N = 12;
    const delay = Math.max(2, Math.round(cfg.duration / N * 100));
    const enc = new GifEncoder({{ width: P.W, height: P.H, delay }});
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      enc.addFrame(offscreenFrame(current, p, t));
    }}
    const blob = new Blob([enc.finish()], {{ type: 'image/gif' }});
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `loadingbars-${{current}}.gif`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}

  $('png-frame').onclick = () => downloadUrl(canvas.toDataURL('image/png'), `loadingbars-${{current}}-frame.png`);
  $('sheet').onclick = exportSheet;
  $('gif').onclick = exportGif;

  function patchJson() {{
    const p = collectPatch();
    if (!p.brandName) delete p.brandName;
    if (!p.tagline) delete p.tagline;
    return p;
  }}

  function buildEmbed() {{
    const patch = patchJson();
    const lines = [
      `<canvas id="loadingbars" data-theme="${{current}}" style="width:100%;max-width:960px"></canvas>`,
      `<script>`,
      `// 先在页面引入本地 ThemedProgress 引擎（Web Audio + Canvas 2D）。`
    ];
    if (Object.keys(patch).length) lines.push(`ThemedProgress.setThemeOverride('${{current}}', ${{JSON.stringify(patch)}});`);
    lines.push(`ThemedProgress.mount(document.getElementById('loadingbars'), '${{current}}');`);
    lines.push(`<\\/script>`);
    return lines.join('\\n');
  }}

  async function copyText(text) {{
    try {{ await navigator.clipboard.writeText(text); }}
    catch(e) {{
      const ta = $('embedOut'); ta.value = text; ta.select();
      document.execCommand('copy');
    }}
  }}

  $('embed').onclick = () => {{ const text = buildEmbed(); $('embedOut').value = text; copyText(text); }};
  $('share').onclick = async () => {{
    const data = {{ title: P.cfgOf(current).name, text: P.cfgOf(current).name, url: location.href }};
    if (navigator.share) {{ try {{ await navigator.share(data); return; }} catch(e) {{}} }}
    copyText(location.href);
  }};
  $('reset').onclick = () => {{ P.clearThemeOverride(current); fillControls(current); restart(); }};

  fillControls(current);
  restart();
}})();
</script>
</body>
</html>'''

workshop = build_workshop().replace('__AUDIO__', audio_engine).replace('__ENGINE__', engine).replace('__GIF__', gif_encoder)
(OUTPUT / 'workshop-preview.html').write_text(workshop, encoding='utf-8')
print((OUTPUT / 'workshop-preview.html').relative_to(ROOT))
