#!/usr/bin/env python3
"""Rebuild the four standalone previews; third-party reference stays untouched."""
# -*- coding: utf-8 -*-
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
audio_engine = (ROOT / 'src/theme-audio.js').read_text(encoding='utf-8')
engine = (ROOT / 'src/progress-themes.js').read_text(encoding='utf-8')
gif_encoder = (ROOT / 'src/gif-encoder.js').read_text(encoding='utf-8')
apng_encoder = (ROOT / 'src/apng-encoder.js').read_text(encoding='utf-8')
assert '</script' not in audio_engine.lower()
assert '</script' not in engine.lower()
assert '</script' not in gif_encoder.lower()
assert '</script' not in apng_encoder.lower()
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
.file-row{{justify-content:flex-start}}
.file-row input[type=file]{{font-size:12px}}
.logo-preview{{display:flex;align-items:center;gap:10px}}
.logo-preview img{{width:34px;height:34px;border-radius:50%;object-fit:cover;border:1px solid #c9c9b6}}
.logo-preview button{{border:1px solid #c9c9b6;background:#fffdf6;border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit}}
details.online{{display:flex;flex-direction:column;gap:8px}}
details.online summary{{cursor:pointer;font-size:13px;color:#6e7468}}
.online label{{justify-content:space-between}}
.online input[type=url],.online input[type=password]{{flex:1;border:1px solid #c9c9b6;border-radius:8px;padding:6px 8px;font:inherit}}
.online button{{border:1px solid #74826d;background:#74826d;color:#fff;border-radius:10px;padding:8px;cursor:pointer;font:inherit}}
.stage{{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:60vh}}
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
    <label>Logo 字符 <input id="logo" type="text" maxlength="3" placeholder="徽标字，可选"></label>
    <label class="file-row">图片 Logo <input id="logoFile" type="file" accept="image/*"></label>
    <div class="logo-preview"><img id="logoPreview" alt="" hidden><button id="logoClear" type="button">移除图片</button></div>
  </div>
  <div class="group">
    <label>一句话描述 <input id="desc" type="text" maxlength="40" placeholder="如：太空、治愈、沙漠…"></label>
    <button id="infer" type="button">按描述自动配置（离线）</button>
    <details class="online">
      <summary>在线生成（可选，默认离线）</summary>
      <label>模型端点 <input id="apiEndpoint" type="url" placeholder="https://example.com/v1/chat/completions"></label>
      <label>密钥 <input id="apiKey" type="password" placeholder="仅存本机会话"></label>
      <button id="inferOnline" type="button">描述→配置（联网）</button>
      <div class="tip">联网模式把描述发送到所填端点；留空端点则始终走离线关键词匹配。</div>
    </details>
  </div>
  <button id="reset" type="button">恢复默认</button>
  <div class="export">
    <button id="png-frame" type="button" class="primary">下载当前帧 PNG</button>
    <button id="webp-frame" type="button">下载当前帧 WebP</button>
    <button id="sheet" type="button">导出 12 帧序列拼图</button>
    <button id="frames-zip" type="button">导出 12 帧 PNG 打包 ZIP</button>
    <button id="gif" type="button">导出 12 帧 GIF</button>
    <button id="apng" type="button">导出 12 帧 APNG</button>
    <button id="webm" type="button">导出循环 WebM 视频</button>
    <div class="tip">GIF / APNG / WebP / 序列帧 / WebM 本地离线生成，无需联网。</div>
    <button id="embed" type="button">复制嵌入片段</button>
    <button id="share" type="button">分享 / 复制配置链接</button>
    <textarea id="embedOut" readonly rows="6" spellcheck="false"></textarea>
  </div>
</aside>
<main class="stage"><div class="brand"><div id="brandNameOut" class="brand-name"></div><div id="taglineOut" class="tagline"></div></div><canvas id="preview" aria-label="加载器实时预览"></canvas></main>
</div>
<script>
__AUDIO__
__ENGINE__
__GIF__
__APNG__
(function () {{
  const P = ThemedProgress;
  const keys = Object.keys(P.THEME_CONFIG);
  let current = keys[0];
  let instance = null;
  let imageLogo = '';
  const $ = id => document.getElementById(id);
  const canvas = $('preview');

  function refreshLogoPreview() {{
    const img = $('logoPreview');
    if (imageLogo) {{ img.src = imageLogo; img.hidden = false; }}
    else {{ img.removeAttribute('src'); img.hidden = true; }}
  }}

  function fillControls(theme) {{
    const c = P.cfgOf(theme);
    $('bg').value = c.background;
    c.frame.forEach((col, i) => {{ $('f' + i).value = col; }});
    $('dur').value = c.duration;
    $('stop').value = c.stop;
    $('speed').value = c.speed;
    $('brandName').value = c.brandName || '';
    $('tagline').value = c.tagline || '';
    const saved = c.logo || '';
    if (saved.startsWith('data:')) {{ imageLogo = saved; $('logo').value = ''; }}
    else {{ imageLogo = ''; $('logo').value = saved; }}
    refreshLogoPreview();
    renderBrand();
  }}

  function renderBrand() {{
    $('brandNameOut').textContent = $('brandName').value.trim();
    $('taglineOut').textContent = $('tagline').value.trim();
  }}

  function collectPatch() {{
    const charLogo = $('logo').value.trim();
    return {{
      background: $('bg').value,
      frame: [$('f0').value, $('f1').value, $('f2').value, $('f3').value],
      duration: Number($('dur').value),
      stop: Number($('stop').value),
      speed: Number($('speed').value),
      brandName: $('brandName').value.trim(),
      tagline: $('tagline').value.trim(),
      logo: imageLogo || charLogo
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
  ['brandName', 'tagline', 'logo'].forEach(id => {{ $(id).addEventListener('input', renderBrand); $(id).addEventListener('change', apply); }});
  $('logoFile').addEventListener('change', e => {{
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {{ imageLogo = String(reader.result); $('logo').value = ''; refreshLogoPreview(); apply(); }};
    reader.readAsDataURL(file);
  }});
  $('logoClear').addEventListener('click', () => {{ imageLogo = ''; refreshLogoPreview(); $('logoFile').value = ''; apply(); }});
  $('desc').addEventListener('keydown', e => {{ if (e.key === 'Enter') applyInference(); }});

  // Wait for any brand image to decode before an off-screen frame export, so
  // the logo is painted into exported frames.
  async function ensureBrandImages() {{
    const cfg = P.cfgOf(current);
    if (cfg.logo && cfg.logo.startsWith('data:')) await P.decodeBrandImage(cfg.logo);
  }}
  function downloadUrl(url, name) {{
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }}

  const BRAND_H = 34;
  function offscreenFrame(theme, p, t, withBrand=false) {{
    const out = document.createElement('canvas');
    out.width = P.W; out.height = P.H + (withBrand ? BRAND_H : 0);
    const octx = out.getContext('2d');
    const cfg = P.cfgOf(theme);
    octx.fillStyle = cfg.background; octx.fillRect(0, 0, out.width, out.height);
    const makeCanvas = (w, h) => {{ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }};
    const buf = makeCanvas(P.W, P.H);
    P.renderFrame(octx, theme, p, t, 0, P.W, out.height, makeCanvas, buf, 0, null);
    return out;
  }}

  async function exportSheet() {{
    await ensureBrandImages();
    const cfg = P.cfgOf(current);
    const N = 12, cols = 4, rows = 3, scale = 0.5;
    const fw = Math.round(P.W * scale), fh = Math.round((P.H + BRAND_H) * scale);
    const sheet = document.createElement('canvas');
    sheet.width = cols * fw; sheet.height = rows * fh;
    const sctx = sheet.getContext('2d');
    sctx.fillStyle = cfg.background; sctx.fillRect(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      const f = offscreenFrame(current, p, t, true);
      sctx.drawImage(f, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
    }}
    downloadUrl(sheet.toDataURL('image/png'), `loadingbars-${{current}}-sheet.png`);
  }}

  // --- Minimal store-only ZIP (no compression), with CRC32. ---
  const crcTable = (() => {{
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {{
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }}
    return t;
  }})();
  function crc32(bytes) {{
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }}
  function buildZip(entries) {{
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    for (const e of entries) {{
      const name = enc.encode(e.name), data = new Uint8Array(e.data);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
      local.setUint16(10, 0, true); local.setUint16(12, 0, true);
      local.setUint32(14, crc, true); local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true); local.setUint16(26, name.length, true);
      local.setUint16(28, 0, true);
      chunks.push(local.buffer, name, data);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true);
      cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true);
      cd.setUint32(24, data.length, true); cd.setUint16(28, name.length, true);
      cd.setUint16(30, 0, true); cd.setUint16(32, 0, true); cd.setUint16(34, 0, true);
      cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(cd.buffer, name);
      offset += local.byteLength + name.length + data.length;
    }}
    const centralStart = offset;
    let centralSize = 0;
    for (const c of central) centralSize += c.byteLength;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true);
    end.setUint16(6, 0, true); end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true); end.setUint32(12, centralSize, true);
    end.setUint32(16, centralStart, true); end.setUint16(20, 0, true);
    return new Blob([...chunks, ...central, end.buffer], {{ type: 'application/zip' }});
  }}

  async function exportFramesZip() {{
    await ensureBrandImages();
    const cfg = P.cfgOf(current);
    const N = 12;
    const entries = [];
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      const f = offscreenFrame(current, p, t, true);
      const blob = awaitBlob(f, 'image/png');
      entries.push({{ name: `frame-${{String(i + 1).padStart(2, '0')}}.png`, data: await blobToBytes(blob) }});
    }}
    const zip = buildZip(entries);
    const url = URL.createObjectURL(zip);
    downloadUrl(url, `loadingbars-${{current}}-frames.zip`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}

  function awaitBlob(canvas, type) {{
    return new Promise(resolve => {{
      if (canvas.toBlob) canvas.toBlob(b => resolve(b || new Blob([canvas.toDataURL(type)])), type);
      else resolve(new Blob([canvas.toDataURL(type)]));
    }});
  }}
  async function blobToBytes(blob) {{ return new Uint8Array(await blob.arrayBuffer()); }}

  function exportWebp() {{
    awaitBlob(canvas, 'image/webp').then(blob => {{
      const url = URL.createObjectURL(blob);
      downloadUrl(url, `loadingbars-${{current}}-frame.webp`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }});
  }}

  async function exportGif() {{
    await ensureBrandImages();
    const cfg = P.cfgOf(current);
    const N = 12;
    const delay = Math.max(2, Math.round(cfg.duration / N * 100));
    const enc = new GifEncoder({{ width: P.W, height: P.H, delay }});
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      enc.addFrame(offscreenFrame(current, p, t, false));
    }}
    const blob = new Blob([enc.finish()], {{ type: 'image/gif' }});
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `loadingbars-${{current}}.gif`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}

  async function exportApng() {{
    await ensureBrandImages();
    const cfg = P.cfgOf(current);
    const N = 12;
    const delayMs = Math.max(20, Math.round(cfg.duration / N * 1000));
    const enc = new ApngEncoder({{ width: P.W, height: P.H, delayMs }});
    for (let i = 0; i < N; i++) {{
      const p = N === 1 ? 0 : (i / (N - 1)) * cfg.stop;
      const t = p * cfg.duration;
      enc.addFrame(offscreenFrame(current, p, t, false));
    }}
    const blob = new Blob([enc.finish()], {{ type: 'image/apng' }});
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `loadingbars-${{current}}.apng`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}

  // WebM: record the live preview canvas for one short loop via captureStream.
  async function exportWebm() {{
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {{ alert('当前浏览器不支持 WebM 录制'); return; }}
    const cfg = P.cfgOf(current);
    const stream = canvas.captureStream(30);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mime ? {{ mimeType: mime, videoBitsPerSecond: 1_200_000 }} : undefined);
    const chunks = [];
    rec.ondataavailable = e => {{ if (e.data.size) chunks.push(e.data); }};
    const stopped = new Promise(res => {{ rec.onstop = res; }});
    rec.start();
    await new Promise(r => setTimeout(r, Math.min(Math.max(1500, cfg.duration * 1000), 3000)));
    rec.stop();
    await stopped;
    stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, {{ type: 'video/webm' }});
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `loadingbars-${{current}}.webm`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}

  $('png-frame').onclick = () => downloadUrl(canvas.toDataURL('image/png'), `loadingbars-${{current}}-frame.png`);
  $('webp-frame').onclick = exportWebp;
  $('sheet').onclick = exportSheet;
  $('frames-zip').onclick = exportFramesZip;
  $('gif').onclick = exportGif;
  $('apng').onclick = exportApng;
  $('webm').onclick = exportWebm;

  function patchJson() {{
    const p = collectPatch();
    if (!p.brandName) delete p.brandName;
    if (!p.tagline) delete p.tagline;
    if (!p.logo) delete p.logo;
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

  // Offline description -> parameter mapping: keyword hits pick a theme, pacing
  // words tune duration/speed. No online AI request is made.
  const THEME_KEYWORDS = {{
    space: ['太空','宇宙','星空','宇航员','火箭','星际','轨道','飞船','火星','卫星'],
    forest: ['森林','树','自然','生长','植物','花园','绿植','春天','成长','绿叶'],
    cats: ['猫','猫咪','宠物','搬家','打包','小猫','喵','窝'],
    ocean: ['海','鱼','潜水','深海','潜艇','海洋','水','珊瑚','潜水艇','浪'],
    desert: ['沙漠','驼队','骆驼','戈壁','黄沙','驼铃','沙丘']
  }};
  const PACE = [
    {{ keys:['快','高速','急促','赶时间','quick'], speed:1.4, duration:22 }},
    {{ keys:['慢','舒缓','治愈','放松','安静','温柔','slow'], speed:.7, duration:34 }},
    {{ keys:['长','耐心','持久','等待久'], speed:1, duration:36 }},
    {{ keys:['短','快完成','几分钟'], speed:1.2, duration:18 }}
  ];

  function inferTheme(desc) {{
    const text = String(desc || '').toLowerCase();
    let best = keys[0], bestScore = 0;
    for (const t of keys) {{
      const score = THEME_KEYWORDS[t].filter(w => text.includes(w.toLowerCase())).length;
      if (score > bestScore) {{ bestScore = score; best = t; }}
    }}
    return best;
  }}

  function applyResolved(theme, pace) {{
    current = theme;
    const base = P.cfgOf(theme);
    const patch = {{ background: base.background, frame: base.frame.slice(),
      duration: pace ? pace.duration : base.duration, stop: base.stop, speed: pace ? pace.speed : base.speed,
      brandName: $('brandName').value.trim(), tagline: $('tagline').value.trim(), logo: $('logo').value.trim() }};
    P.setThemeOverride(theme, patch);
    wrap.querySelectorAll('.theme-btn').forEach(x => x.classList.toggle('active', x.dataset.theme === theme));
    fillControls(theme);
    restart();
  }}

  function applyInference() {{
    const desc = $('desc').value.trim();
    const theme = inferTheme(desc);
    const pace = PACE.find(p => p.keys.some(k => desc.toLowerCase().includes(k.toLowerCase())));
    applyResolved(theme, pace);
  }}

  // Optional online mode: call a user-configured OpenAI-compatible chat endpoint.
  // With no endpoint filled, it falls back to the offline keyword mapping.
  async function applyInferenceOnline() {{
    const endpoint = $('apiEndpoint').value.trim();
    const key = $('apiKey').value.trim();
    const desc = $('desc').value.trim();
    if (!endpoint) {{ applyInference(); return; }}
    try {{
      const sys = '你是像素加载动画配置器。只输出 JSON：{{"theme":"space|forest|cats|ocean|desert","speed":0.7到1.4,"duration":18到36}}，theme 必须是这五个之一。';
      const resp = await fetch(endpoint, {{
        method: 'POST',
        headers: Object.assign({{ 'Content-Type': 'application/json' }}, key ? {{ Authorization: 'Bearer ' + key }} : {{}}),
        body: JSON.stringify({{ messages: [{{ role: 'system', content: sys }}, {{ role: 'user', content: desc }}], response_format: {{ type: 'json_object' }} }})
      }});
      const j = await resp.json();
      const content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '{{}}';
      const parsed = JSON.parse(content);
      const theme = keys.includes(parsed.theme) ? parsed.theme : inferTheme(desc);
      const pace = PACE.find(p => p.keys.some(k => desc.toLowerCase().includes(k.toLowerCase())));
      applyResolved(theme, pace);
    }} catch(e) {{ applyInference(); }}
  }}

  function encodeState() {{
    const state = {{ theme: current, patch: patchJson() }};
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    return b64.replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }}
  function decodeState(token) {{
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b64))));
  }}
  function configUrl() {{ return location.origin + location.pathname + '#cfg=' + encodeState(); }}

  async function copyText(text) {{
    try {{ await navigator.clipboard.writeText(text); }}
    catch(e) {{
      const ta = $('embedOut'); ta.value = text; ta.select();
      document.execCommand('copy');
    }}
  }}

  $('infer').onclick = applyInference;
  $('inferOnline').onclick = applyInferenceOnline;
  $('embed').onclick = () => {{ const text = buildEmbed(); $('embedOut').value = text; copyText(text); }};
  $('share').onclick = async () => {{
    const url = configUrl();
    const cfg = P.cfgOf(current);
    let file = null;
    try {{
      const blob = await awaitBlob(canvas, 'image/png');
      if (blob && blob.size) file = new File([blob], `loadingbars-${{current}}.png`, {{ type: 'image/png' }});
    }} catch(e) {{}}
    const data = {{ title: cfg.name, text: cfg.name, url, files: file ? [file] : [] }};
    if (navigator.share) {{
      if (file && navigator.canShare && navigator.canShare(data)) {{ try {{ await navigator.share(data); return; }} catch(e) {{}} }}
      try {{ await navigator.share({{ title: data.title, text: data.text, url: url }}); return; }} catch(e) {{}}
    }}
    copyText(url);
  }};
  $('reset').onclick = () => {{ P.clearThemeOverride(current); fillControls(current); restart(); }};

  // Restore a shared configuration from the URL hash on load.
  (function restoreFromHash() {{
    const m = (location.hash || '').match(/#cfg=([^&]+)/);
    if (!m) {{ fillControls(current); restart(); return; }}
    try {{
      const state = decodeState(m[1]);
      if (state.theme && keys.includes(state.theme)) current = state.theme;
      if (state.patch && typeof state.patch === 'object') P.setThemeOverride(current, state.patch);
      wrap.querySelectorAll('.theme-btn').forEach(x => x.classList.toggle('active', x.dataset.theme === current));
    }} catch(e) {{}}
    fillControls(current);
    restart();
  }})();
}})();
</script>
</body>
</html>'''

workshop = build_workshop().replace('__AUDIO__', audio_engine).replace('__ENGINE__', engine).replace('__GIF__', gif_encoder).replace('__APNG__', apng_encoder)
(OUTPUT / 'workshop-preview.html').write_text(workshop, encoding='utf-8')
print((OUTPUT / 'workshop-preview.html').relative_to(ROOT))

# --- Standalone particle facade: isolated from the base themes, 2D flow field
# with a WebGL probe path. Does not ship into the extension or Android assets.
particle_engine = (ROOT / 'src/particles.js').read_text(encoding='utf-8')
assert '</script' not in particle_engine.lower()

def build_particles():
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>粒子门面 · 本地预览</title>
<link rel="icon" href="data:,">
<style>
*{{box-sizing:border-box;-webkit-tap-highlight-color:transparent}}
html,body{{margin:0;min-height:100%;background:#0d1727;color:#e8eef0;font:15px/1.6 system-ui,-apple-system,"PingFang SC",sans-serif}}
.wrap{{display:flex;flex-direction:column;gap:12px;max-width:1100px;margin:auto;padding:20px}}
h1{{margin:0;font-size:19px}}
.sub{{color:#93a7ad;font-size:13px;margin:-8px 0 0}}
canvas{{display:block;width:100%;height:clamp(240px,60vh,520px);border:1px solid #263d4d;border-radius:14px;background:#0d1727;touch-action:none;outline:0}}
</style>
</head>
<body>
<div class="wrap">
  <div><h1>粒子流场门面款</h1><p class="sub">独立演示页，不影响五款基础主题；浏览器不支持 WebGL 时自动降级 2D 流场。</p></div>
  <canvas id="particle" aria-label="粒子流场门面预览"></canvas>
</div>
<script>
__PARTICLES__
ParticleShowcase.mount(document.getElementById('particle'), {{ count: 180, background: '#0d1727' }});
</script>
</body>
</html>'''

showcase = build_particles().replace('__PARTICLES__', particle_engine)
(OUTPUT / 'particles-showcase.html').write_text(showcase, encoding='utf-8')
print((OUTPUT / 'particles-showcase.html').relative_to(ROOT))
