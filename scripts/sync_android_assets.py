#!/usr/bin/env python3
"""Sync the shared engine from the rebuilt demos into the Android WebView assets.

The Android pages keep their own <head> (including the roundRect polyfill for
older WebViews); only the final <script> block (audio engine + canvas engine +
mount call) is replaced so the three ends stay on the same engine source.
"""
# -*- coding: utf-8 -*-
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEMOS = ROOT / 'demos'
ASSETS = ROOT / 'android-app' / 'app' / 'src' / 'main' / 'assets'

# android asset page -> rebuilt demos page
MAP = {
    'space.html': 'space-station.html',
    'forest.html': 'forest-growth.html',
    'cats.html': 'cat-moving.html',
    'ocean.html': 'ocean.html',
    'desert.html': 'desert.html',
}

SCRIPT_RE = re.compile(r'<script>([\s\S]*?)</script>')


def demo_script(demo_name: str) -> str:
    text = (DEMOS / demo_name).read_text(encoding='utf-8')
    blocks = SCRIPT_RE.findall(text)
    if len(blocks) != 1:
        raise SystemExit(f'{demo_name}: expected 1 script block, found {len(blocks)}')
    return blocks[0]


def sync(android_name: str, demo_name: str) -> None:
    target = ASSETS / android_name
    android = target.read_text(encoding='utf-8')
    demo_block = demo_script(demo_name)

    matches = list(SCRIPT_RE.finditer(android))
    if len(matches) < 2:
        raise SystemExit(f'{android_name}: expected polyfill + engine script blocks, found {len(matches)}')

    # Keep every earlier block (polyfill etc.); replace only the final engine block.
    last = matches[-1]
    out = android[:last.start(1)] + demo_block + android[last.end(1):]

    if 'THEME_CONFIG' not in out:
        raise SystemExit(f'{android_name}: sync result missing THEME_CONFIG')
    if 'const THEMES = {' in out:
        raise SystemExit(f'{android_name}: stale literal THEMES table still present')

    target.write_text(out, encoding='utf-8')
    print(f'{android_name}  <-  demos/{demo_name}  ({len(out)} chars)')


if __name__ == '__main__':
    for android_name, demo_name in MAP.items():
        sync(android_name, demo_name)
    print('android assets synced')
