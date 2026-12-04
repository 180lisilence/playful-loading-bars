#!/usr/bin/env python3
"""Inject a roundRect polyfill into theme HTML assets for old WebView kernels (Chrome < 99)."""
import os
import re

ASSETS = os.path.join(os.path.dirname(__file__), "..", "app", "src", "main", "assets")
TARGETS = ["space.html", "forest.html", "cats.html", "ocean.html", "desert.html"]
MARK = "/* roundRect-polyfill */"

POLYFILL = """<script>
%s
if(!CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){
    var tl=0,tr=0,br=0,bl=0;
    if(typeof r==='number'){tl=tr=br=bl=r;}
    else if(Array.isArray(r)){tl=r[0]||0;tr=r[1]||tl;br=r[2]||tl;bl=r[3]||tr;}
    else if(r){tl=r.tl||0;tr=r.tr||0;br=r.br||0;bl=r.bl||0;}
    this.moveTo(x+tl,y);
    this.lineTo(x+w-tr,y);
    if(tr)this.arcTo(x+w,y,x+w,y+h,tr);
    this.lineTo(x+w,y+h-br);
    if(br)this.arcTo(x+w,y+h,x,y+h,br);
    this.lineTo(x+bl,y+h);
    if(bl)this.arcTo(x,y+h,x,y,bl);
    this.lineTo(x,y+tl);
    if(tl)this.arcTo(x,y,x+w,y,tl);
    this.closePath();
    return this;
  };
}
</script>
""" % MARK

for name in TARGETS:
    path = os.path.join(ASSETS, name)
    with open(path, "r", encoding="utf-8") as f:
        html = f.read()
    if MARK in html:
        print("skip (already injected):", name)
        continue
    if "</head>" not in html:
        raise SystemExit("</head> not found in " + name)
    html = html.replace("</head>", POLYFILL + "</head>", 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    print("injected:", name)
