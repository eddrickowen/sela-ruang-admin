#!/usr/bin/env python3
"""Bundle Sela Admin Workspace into a 100% self-contained single HTML file."""
import base64
import json
import mimetypes
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INDEX_HTML = ROOT / "index.html"
ASSETS_DIR = ROOT / "assets"
OUT_WORKSPACE = ROOT / "sela-standalone.html"
OUT_ARTIFACT = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "5fac81d6-c7db-4c5b-8e6e-5b37b7e84b19/sela_admin_workspace.html"
)

MIME_OVERRIDES = {
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def asset_data_uri(path: Path) -> str:
    mime = MIME_OVERRIDES.get(path.suffix.lower()) or mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def build():
    html = INDEX_HTML.read_text(encoding="utf-8")

    css_files = re.findall(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>', html)
    js_files = re.findall(r'<script\s+src="([^"]+)"\s*></script>', html)

    assets_map = {}
    for p in sorted(ASSETS_DIR.iterdir()):
        if p.is_file() and p.name != "icons.svg":
            assets_map[f"assets/{p.name}"] = asset_data_uri(p)

    # Read and inline icons.svg sprite
    icons_svg = (ASSETS_DIR / "icons.svg").read_text(encoding="utf-8").strip()
    icons_svg = re.sub(r'^<\?xml[^>]*\?>\s*', '', icons_svg)
    icons_svg = re.sub(
        r'<svg\b([^>]*)>',
        lambda m: f'<svg{m.group(1)} id="sela-icon-sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">',
        icons_svg,
        count=1,
    )

    # Inline CSS with data-URI rewrites for assets/...
    css_chunks = []
    for href in css_files:
        fname = href.split("?")[0]
        css_text = (ROOT / fname).read_text(encoding="utf-8")

        def repl_css_url(m):
            quote = m.group(1) or ""
            target = m.group(2).strip()
            clean = target.split("?")[0].split("#")[0].lstrip("./")
            if clean in assets_map:
                return f"url({quote}{assets_map[clean]}{quote})"
            return m.group(0)

        css_text = re.sub(r'url\((["\']?)([^)"\']+)\1\)', repl_css_url, css_text)
        css_chunks.append(f"/* === {fname} === */\n{css_text}")
    bundled_css = "\n\n".join(css_chunks)

    # Inline JS with icons.svg#... -> #... and asset path replacements
    js_chunks = [
        f"window.__SELA_ASSETS__ = {json.dumps(assets_map)};\n"
        "(function(){\n"
        "  const map = window.__SELA_ASSETS__;\n"
        "  function resolve(v){ return typeof v === 'string' && map[v.split('?')[0]] ? map[v.split('?')[0]] : v; }\n"
        "  const origSetAttr = Element.prototype.setAttribute;\n"
        "  Element.prototype.setAttribute = function(k, v){\n"
        "    if((k === 'src' || k === 'href') && typeof v === 'string'){\n"
        "      if(v.startsWith('assets/icons.svg')) v = '#' + v.split('#')[1];\n"
        "      else v = resolve(v);\n"
        "    }\n"
        "    return origSetAttr.call(this, k, v);\n"
        "  };\n"
        "  function patchTree(root){\n"
        "    if(!root || root.nodeType !== 1) return;\n"
        "    if(root.tagName === 'IMG' && root.getAttribute('src') && map[root.getAttribute('src').split('?')[0]]){\n"
        "      origSetAttr.call(root, 'src', map[root.getAttribute('src').split('?')[0]]);\n"
        "    }\n"
        "    if(root.tagName === 'A' && root.getAttribute('href') && map[root.getAttribute('href').split('?')[0]]){\n"
        "      origSetAttr.call(root, 'href', map[root.getAttribute('href').split('?')[0]]);\n"
        "    }\n"
        "    if(root.querySelectorAll){\n"
        "      root.querySelectorAll('img[src^=\"assets/\"]').forEach(el => {\n"
        "        const k = el.getAttribute('src').split('?')[0];\n"
        "        if(map[k]) origSetAttr.call(el, 'src', map[k]);\n"
        "      });\n"
        "      root.querySelectorAll('a[href^=\"assets/\"]').forEach(el => {\n"
        "        const k = el.getAttribute('href').split('?')[0];\n"
        "        if(map[k]) origSetAttr.call(el, 'href', map[k]);\n"
        "      });\n"
        "      root.querySelectorAll('use[href^=\"assets/icons.svg\"]').forEach(el => {\n"
        "        const h = el.getAttribute('href');\n"
        "        if(h && h.includes('#')) origSetAttr.call(el, 'href', '#' + h.split('#')[1]);\n"
        "      });\n"
        "    }\n"
        "  }\n"
        "  const obs = new MutationObserver(ms => {\n"
        "    for(const m of ms) for(const n of m.addedNodes) patchTree(n);\n"
        "  });\n"
        "  if(document.body) obs.observe(document.body, {subtree:true, childList:true});\n"
        "  else document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, {subtree:true, childList:true}));\n"
        "})();"
    ]

    for src in js_files:
        fname = src.split("?")[0]
        code = (ROOT / fname).read_text(encoding="utf-8")
        # Rewrite icons.svg references to local fragment
        code = re.sub(r'assets/icons\.svg(?:\?v=\d+)?#', '#', code)
        # Rewrite single-quoted JS string literals first, then HTML src attributes inside template literals
        for asset_key in assets_map:
            code = code.replace(f"'{asset_key}'", f"window.__SELA_ASSETS__['{asset_key}']")
            code = code.replace(f'src="{asset_key}"', f'src="${{window.__SELA_ASSETS__[\'{asset_key}\']}}"')
        # Rewrite template-literal avatar paths `assets/${c.img}.webp`
        code = code.replace(
            'src="assets/${c.img}.webp"',
            'src="${window.__SELA_ASSETS__[\'assets/\'+c.img+\'.webp\']||(\'assets/\'+c.img+\'.webp\')}"',
        )
        # Escape </script> inside JS string literals safely
        code = code.replace("</script>", "<\\/script>")
        js_chunks.append(f"// === {fname} ===\n{code}")

    bundled_js = "\n\n".join(js_chunks)

    favicon_uri = assets_map.get("assets/sela.svg", "")
    standalone = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#121413">
<title>Sela · Admin workspace</title>
<meta name="description" content="Multi-account inbox and team workspace.">
<link rel="icon" type="image/svg+xml" href="{favicon_uri}">
<style>
{bundled_css}
</style>
</head>
<body>
{icons_svg}
<div id="app"></div><dialog id="modal"></dialog><div id="toast" role="status"></div><div id="chat-feedback" class="visually-hidden" role="status"></div>
<script>
{bundled_js}

prepareConversationData();initializeProduct();restoreMedia();
</script>
</body>
</html>
"""

    OUT_WORKSPACE.write_text(standalone, encoding="utf-8")
    if OUT_ARTIFACT.parent.exists():
        OUT_ARTIFACT.write_text(standalone, encoding="utf-8")
    print(f"Bundled {len(css_files)} CSS, {len(js_files)} JS, {len(assets_map)} assets -> {OUT_WORKSPACE.stat().st_size:,} bytes")


if __name__ == "__main__":
    build()
