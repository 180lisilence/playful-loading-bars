#!/usr/bin/env python3
"""Sync the shared engine into the extension and package it.

The extension never contains hand-edited copies of the engine: it is copied from
src/ so the web demos and the extension always animate identically.
"""
# -*- coding: utf-8 -*-
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'
ENGINE = EXT / 'engine'
DIST = ROOT / 'dist'
VERSION = re.search(r'"version":\s*"([^"]+)"', (EXT / 'manifest.json').read_text(encoding='utf-8')).group(1)
SOURCES = {
    'progress-themes.js': 'themed-progress.js',
    'theme-audio.js': 'themed-audio.js',
}
REQUIRED = [
    'manifest.json', 'background.js',
    'monitor/monitor.html', 'monitor/monitor.js', 'monitor/monitor.css', 'monitor/download-progress.js',
    'popup/popup.html', 'popup/popup.js', 'popup/popup.css',
    'options/options.html', 'options/options.js', 'options/options.css',
    'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png',
]


def sync_engine():
    ENGINE.mkdir(parents=True, exist_ok=True)
    for src_name, out_name in SOURCES.items():
        text = (ROOT / 'src' / src_name).read_text(encoding='utf-8')
        if '</script' in text.lower():
            raise SystemExit(f'{src_name} contains </script, cannot inline into extension pages')
        for bad in ('http://', 'https://'):
            if bad in text and 'noclipepe' not in text:
                # Local-only engine: any remote reference would violate MV3's remote-code rule.
                hits = [line for line in text.splitlines() if bad in line]
                raise SystemExit(f'{src_name} references a remote URL: {hits[:2]}')
        (ENGINE / out_name).write_text(text, encoding='utf-8')
        print(f'engine/{out_name}  <- src/{src_name}')


def check_files():
    missing = [name for name in REQUIRED if not (EXT / name).exists()]
    if missing:
        raise SystemExit('missing extension files: ' + ', '.join(missing))
    for name in REQUIRED:
        if (EXT / name).stat().st_size == 0:
            raise SystemExit('empty extension file: ' + name)
    print(f'checked {len(REQUIRED)} required files')


def package():
    DIST.mkdir(exist_ok=True)
    target = DIST / f'pixel-download-bar-{VERSION}.zip'
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(EXT.rglob('*')):
            if path.is_file():
                zf.write(path, path.relative_to(EXT).as_posix())
    print(f'{target.relative_to(ROOT)}  ({target.stat().st_size} bytes)')
    return target


if __name__ == '__main__':
    sync_engine()
    check_files()
    package()
