"""
Package the HTML5 export (docs/) for a claude.ai artifact link.

The artifact host may run scripts before the document body exists, so the page starts the game once
it does. Usage: python3 tools/publish/make_link_build.py <out dir>
Writes <out dir>/build/: index.html (the page) and the game's script files; publish every file in it.
"""
import os
import re
import shutil
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
out = os.path.abspath(sys.argv[1])
build = os.path.join(out, "build")
shutil.rmtree(build, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, "docs"), build)
src = open(os.path.join(build, "index.html")).read()
scripts = re.findall(r'<script src="[^"]+" crossorigin="anonymous"></script>', src)
inline = src[src.index("<body>") + 6:src.index("</body>")]
a = inline.index("(function() {")
b = inline.index("})();", a) + len("})();")
inline = inline[:a] + "function svStart() {\n" + inline[a:b] + "\n}\nif (document.body) svStart();\nelse document.addEventListener('DOMContentLoaded', svStart);" + inline[b:]
page = """<!DOCTYPE html>
<html><head>
<title>Survive (working title)</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<style>
  :root { color-scheme: dark; }
  html, body { height: 100%; }
  body { margin: 0; padding: 0; background: #000; overflow: hidden; }
  #canvasArea { margin-left: auto; margin-right: auto; overflow: hidden; }
</style>
""" + "\n".join(scripts) + "\n</head><body>\n" + inline + "\n</body></html>\n"
for f in ("manifest.webmanifest", ".nojekyll"):
    p = os.path.join(build, f)
    if os.path.exists(p):
        os.remove(p)
open(os.path.join(build, "index.html"), "w").write(page)
n = sum(len(f) for _, _, f in os.walk(build))
print("link build:", build, "files:", n)
