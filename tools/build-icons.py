#!/usr/bin/env python3
"""Rebuilds the icon sprite in index.html from tools/icons.json.

Each entry is {"lucide": "<file name>"} (fetched from lucide-static, ISC licence)
or {"svg": "<inner markup>"} for icons drawn by hand; a hand-drawn icon may carry its own
"viewBox" (default 0 0 24 24) and never sets a stroke: the sprite style does. Run when the list changes:
    python3 tools/build-icons.py
"""
import json, re, sys, urllib.request, pathlib

LUCIDE = 'https://unpkg.com/lucide-static@1.88.0/icons/%s.svg'
root = pathlib.Path(__file__).resolve().parent.parent
icons = json.loads((root / 'tools/icons.json').read_text())

def inner(svg):
    body = re.sub(r'<!--.*?-->', '', svg, flags=re.S)
    body = re.sub(r'^\s*<svg[^>]*>', '', body, flags=re.S)
    body = re.sub(r'</svg>\s*$', '', body)
    return re.sub(r'\s+', ' ', body).strip()

symbols = []
for name in sorted(icons):
    spec = icons[name]
    if 'lucide' in spec:
        with urllib.request.urlopen(LUCIDE % spec['lucide']) as r:
            markup = inner(r.read().decode())
    else:
        markup = spec['svg']
    symbols.append('<symbol id="i-%s" viewBox="%s">%s</symbol>' % (name, spec.get('viewBox', '0 0 24 24'), markup))

block = ('<!-- icons:start -->\n<!-- Lucide icons, ISC licence, lucide.dev -->\n'
         '<svg width="0" height="0" style="position:absolute" aria-hidden="true">\n'
         + '\n'.join(symbols) + '\n</svg>\n<!-- icons:end -->')
page = (root / 'index.html').read_text()
if '<!-- icons:start -->' in page:
    page = re.sub(r'<!-- icons:start -->.*?<!-- icons:end -->', lambda m: block, page, flags=re.S)
else:
    page = page.replace('<body>\n', '<body>\n' + block + '\n', 1)
(root / 'index.html').write_text(page)
print('wrote %d symbols' % len(symbols))
