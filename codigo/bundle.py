#!/usr/bin/env python3
"""Empacota o jogo num HTML unico (JS inline + imagens em base64)."""
import base64, os, re, sys

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SRC, "..", "jogo", "champions-reborn.html")

html = open(os.path.join(SRC, "index.html")).read()
scripts = ["core.js", "art.js", "battle.js", "ui.js", "main.js"]
js = "\n".join(open(os.path.join(SRC, s)).read() for s in scripts)

# imagens -> data URI, registradas num mapa
img_map = {}
for f in sorted(os.listdir(os.path.join(SRC, "assets"))):
    if not f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        continue
    key = os.path.splitext(f)[0]
    mime = "image/webp" if f.endswith(".webp") else ("image/png" if f.lower().endswith(".png") else "image/jpeg")
    data = base64.b64encode(open(os.path.join(SRC, "assets", f), "rb").read()).decode()
    img_map[key] = f"data:{mime};base64,{data}"

# substitui o carregamento por URLs embutidas (falha se o trecho do art.js mudar)
LOAD_LINE = "    im.src = 'assets/' + (n.startsWith('bg-') ? n + '.jpg' : n.startsWith('kael-') ? n + '.webp' : n + '.png');"
assert LOAD_LINE in js, "linha de carregamento do art.js mudou; atualize o bundle.py"
js = js.replace(
    LOAD_LINE,
    "    im.src = window.__ASSETS[n];"
)

faltam = [n for n in re.findall(r"'((?:hero|mon|boss|bg|kael)-[a-z-]+)'", open(os.path.join(SRC, "art.js")).read()) if n not in img_map]
assert not faltam, "assets citados no art.js sem arquivo: %s" % faltam

bundle = "window.__ASSETS = " + "{" + ",".join(f'"{k}":"{v}"' for k, v in img_map.items()) + "};\n" + js

# monta o HTML final: remove as tags <script src> e injeta o bundle
html = re.sub(r'\s*<script src="[^"]+"></script>', "", html)
html = html.replace("</body>", "<script>\n" + bundle + "\n</script>\n</body>")

os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w").write(html)
print("gerado:", OUT)
print("tamanho: %.1f MB" % (os.path.getsize(OUT) / 1024 / 1024))
print("assets embutidos:", len(img_map))
