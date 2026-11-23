"""Inline the editable preview's local scripts into a standalone HTML file."""
from pathlib import Path
import re

source = Path(__file__).resolve().parent
template = (source / "preview.html").read_text(encoding="utf-8")

def inline_script(match):
    script = (source / match.group(1)).read_text(encoding="utf-8")
    assert "</script" not in script.lower()
    return "<script>\n" + script + "\n</script>"

page, count = re.subn(r'<script src="([\w-]+\.js)"></script>', inline_script, template)
assert count > 0, "The preview template has no local scripts."
(source.parent / "index.html").write_text(page, encoding="utf-8")
