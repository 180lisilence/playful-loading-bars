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
