"""Check that an image host serves every portal image byte-identical to the laptop copy.

Downloads each file in data/web/{full,preview,thumb} from the host and compares its MD5 with the
local file. Reports missing, changed and failed files; exits with 1 if any file is not identical.

    python -I scripts/verify_image_host.py https://ana-portal-images.indus-annotation-portal.workers.dev

Only the three image folders are checked; data/web/private is never read or sent anywhere.
"""

from __future__ import annotations

import argparse
import hashlib
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "data" / "web"
KINDS = ("full", "preview", "thumb")


def md5_file(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def check(base: str, rel: str, local: Path) -> tuple[str, str]:
    url = f"{base}/{rel}"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "portal-image-check"})
            with urllib.request.urlopen(req, timeout=120) as r:
                h = hashlib.md5()
                for chunk in iter(lambda: r.read(1 << 20), b""):
                    h.update(chunk)
            return ("ok" if h.hexdigest() == md5_file(local) else "changed", rel)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return ("missing", rel)
            err = f"HTTP {e.code}"
        except Exception as e:  # network hiccup: retry
            err = type(e).__name__
        time.sleep(2 * (attempt + 1))
    return (f"failed ({err})", rel)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("base", help="the host's address, e.g. https://example.workers.dev")
    ap.add_argument("--workers", type=int, default=16)
    args = ap.parse_args()
    base = args.base.rstrip("/")

    files = [(f"{k}/{p.name}", p) for k in KINDS for p in sorted((ROOT / k).iterdir()) if p.is_file()]
    print(f"checking {len(files)} files at {base}")
    results: dict[str, list[str]] = {}
    done = 0
    t0 = time.time()
    with ThreadPoolExecutor(args.workers) as pool:
        futures = [pool.submit(check, base, rel, path) for rel, path in files]
        for fut in as_completed(futures):
            status, rel = fut.result()
            results.setdefault(status, []).append(rel)
            done += 1
            if done % 500 == 0:
                print(f"  {done}/{len(files)} ({time.time() - t0:.0f}s)", flush=True)

    ok = len(results.pop("ok", []))
    print(f"identical: {ok} of {len(files)}")
    for status, rels in sorted(results.items()):
        print(f"{status}: {len(rels)} (first: {', '.join(sorted(rels)[:5])})")
    if results:
        return 1
    print("all good")
    return 0


if __name__ == "__main__":
    sys.exit(main())
