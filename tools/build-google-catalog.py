#!/usr/bin/env python3
"""Builds data/google-fonts.json: the list of Google Fonts families the app can add.

Reads the google/fonts repository tree (GitHub API) and Google's metadata list, both public.
Run from the repository root:  python3 tools/build-google-catalog.py
"""
import collections, json, re, sys, urllib.request

REPO = 'google/fonts'
LICENSES = ('ofl', 'apache', 'ufl')
OUT = 'data/google-fonts.json'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'type-warp-catalog'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode('utf-8')


def key(name):
    return re.sub(r'[^a-z0-9]', '', name.lower())


def main():
    commit = json.loads(get('https://api.github.com/repos/%s/commits/main' % REPO))
    sha, tree_sha = commit['sha'], commit['commit']['tree']['sha']
    tree = json.loads(get('https://api.github.com/repos/%s/git/trees/%s?recursive=1' % (REPO, tree_sha)))
    if tree.get('truncated'):
        sys.exit('the repository tree was truncated')
    raw = get('https://fonts.google.com/metadata/fonts')
    meta = json.loads(raw[raw.index('{'):])['familyMetadataList']

    files = collections.defaultdict(list)       # (license, folder) -> [(file, size)]
    for e in tree['tree']:
        p = e['path'].split('/')
        # only files directly inside a family folder: static/ subfolders hold copies of variable fonts
        if e['type'] == 'blob' and len(p) == 3 and p[0] in LICENSES and p[2].endswith('.ttf'):
            files[(p[0], p[1])].append((p[2], e['size']))
    folders = {folder: lic for (lic, folder) in files}

    cats = sorted(set(f['category'] for f in meta))
    out = []
    for f in meta:
        folder = key(f['family'])
        if folder not in folders:
            continue
        lic = folders[folder]
        listed = sorted(files[(lic, folder)])
        variable = [x for x in listed if '[' in x[0]]
        use = variable or listed
        out.append({
            'n': f['family'], 'c': cats.index(f['category']), 'p': f.get('popularity') or 99999,
            'd': '%s/%s' % (lic, folder), 'f': [x[0] for x in use], 'z': sum(x[1] for x in use),
            'v': 1 if variable else 0,
            's': [s for s in f.get('subsets', []) if s != 'menu'],
        })
    out.sort(key=lambda x: x['p'])
    for x in out:
        del x['p']                          # only the order was needed
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump({'sha': sha, 'cats': cats, 'fonts': out}, fh, ensure_ascii=False, separators=(',', ':'))
    print('%d families, commit %s' % (len(out), sha[:10]))


if __name__ == '__main__':
    main()
