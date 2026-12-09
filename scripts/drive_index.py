"""Index the portal's images on Google Drive and check them against the local copy.

Reads a shared Drive folder (anyone-with-the-link) that holds full/, preview/ and thumb/ through
the Drive API with the portal's API key, then:
  * matches every Drive file to the local file in data/web by name,
  * compares Drive's MD5 checksum with the local file's (catches any change on upload),
  * optionally downloads N full images through the same URL the browser will use, byte for byte,
  * writes data/web/drive_ids.json: { "full/<key>.webp": "<drive file id>", ... }.

The API key is restricted to the portal's websites, so requests send the portal's address as Referer.

Usage:
  python scripts/drive_index.py <folder link or id> [--local data/web] [--download 10] [--referer http://localhost:5180/]
"""
import argparse
import hashlib
import json
import os
import re
import sys
import urllib.parse
import urllib.request

API = 'https://www.googleapis.com/drive/v3/files'
KINDS = ('full', 'preview', 'thumb')


def api_key() -> str:
    path = os.path.join(os.path.dirname(__file__), '..', 'web', '.env.local')
    m = re.search(r'^VITE_GOOGLE_API_KEY=(\S+)', open(path, encoding='utf-8').read(), re.M)
    if not m:
        sys.exit('VITE_GOOGLE_API_KEY is missing from web/.env.local')
    return m.group(1)


def get(url: str, referer: str) -> bytes:
    req = urllib.request.Request(url, headers={'Referer': referer, 'User-Agent': 'ana-portal-indexer'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f'Drive API error {e.code}: {e.read().decode("utf-8", "replace")[:500]}')


def children(folder: str, key: str, referer: str) -> list[dict]:
    out, token = [], None
    while True:
        q = {
            'q': f"'{folder}' in parents and trashed = false",
            'fields': 'nextPageToken, files(id, name, mimeType, size, md5Checksum)',
            'pageSize': '1000',
            'key': key,
            'supportsAllDrives': 'true',
            'includeItemsFromAllDrives': 'true',
        }
        if token:
            q['pageToken'] = token
        data = json.loads(get(f'{API}?{urllib.parse.urlencode(q)}', referer))
        out += data.get('files', [])
        token = data.get('nextPageToken')
        if not token:
            return out


def md5(path: str) -> str:
    h = hashlib.md5()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--local', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'web'))
    ap.add_argument('--download', type=int, default=0, help='also download N full images and compare bytes')
    ap.add_argument('--referer', default='http://localhost:5180/')
    ap.add_argument('--out', default=None, help='where to write the id map (default: <local>/drive_ids.json)')
    ap.add_argument('--manifest', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'web', 'manifest.json'))
    ap.add_argument('--write-manifest', default=None, help='write the image list with Drive ids here (e.g. web/public/manifest.json)')
    a = ap.parse_args()

    m = re.search(r'folders/([A-Za-z0-9_-]+)', a.folder)
    folder = m.group(1) if m else a.folder
    key = api_key()

    top = children(folder, key, a.referer)
    subs = {f['name']: f['id'] for f in top if f['mimeType'] == 'application/vnd.google-apps.folder'}
    missing = [k for k in KINDS if k not in subs]
    if missing:
        sys.exit(f'Folder must contain {KINDS}; missing {missing}. Found: {sorted(subs) or [f["name"] for f in top]}')

    ids, problems, checked = {}, [], 0
    for kind in KINDS:
        files = children(subs[kind], key, a.referer)
        names = [f['name'] for f in files]
        dupes = {n for n in names if names.count(n) > 1}
        if dupes:
            problems.append(f'{kind}: duplicate names on Drive {sorted(dupes)[:5]}')
        for f in files:
            rel = f'{kind}/{f["name"]}'
            local = os.path.join(a.local, kind, f['name'])
            if not os.path.exists(local):
                problems.append(f'{rel}: on Drive but not in the local copy')
                continue
            if f.get('md5Checksum') and f['md5Checksum'] != md5(local):
                problems.append(f'{rel}: checksum differs from the local file')
            checked += 1
            ids[rel] = f['id']
        print(f'{kind}: {len(files)} files on Drive', flush=True)

    downloaded = 0
    if a.download:
        for rel, fid in [x for x in ids.items() if x[0].startswith('full/')][: a.download]:
            body = get(f'{API}/{fid}?alt=media&key={key}', a.referer)
            with open(os.path.join(a.local, rel), 'rb') as f:
                if body != f.read():
                    problems.append(f'{rel}: downloaded bytes differ from the local file')
            downloaded += 1

    out = a.out or os.path.join(a.local, 'drive_ids.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(ids, f, separators=(',', ':'), sort_keys=True)

    if a.write_manifest and not problems:
        # The portal's image list, with each image's Drive ids. Images not on Drive keep loading locally.
        manifest = json.load(open(a.manifest, encoding='utf-8'))
        on_drive = 0
        for s in manifest['samples']:
            for im in s['images']:
                drive = {k: ids[im[k]] for k in KINDS if im[k] in ids}
                if drive:
                    im['drive'] = drive
                    on_drive += len(drive) == len(KINDS)
                else:
                    im.pop('drive', None)
        os.makedirs(os.path.dirname(os.path.abspath(a.write_manifest)), exist_ok=True)
        with open(a.write_manifest, 'w', encoding='utf-8') as f:
            json.dump(manifest, f, separators=(',', ':'))
        print(f'image list with Drive ids: {a.write_manifest} ({on_drive} of {manifest["imageCount"]} images fully on Drive)')

    print(f'matched {checked} files by name and checksum; downloaded and compared {downloaded} full images')
    print(f'id map: {out} ({len(ids)} entries)')
    if problems:
        print(f'PROBLEMS ({len(problems)}):')
        for p in problems[:50]:
            print('  ', p)
        sys.exit(1)
    print('all good')


if __name__ == '__main__':
    main()
