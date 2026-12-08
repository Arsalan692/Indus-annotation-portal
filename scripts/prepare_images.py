"""Prepare the AIDA images for the annotation portal.

For every image in the AIDA folder this writes:
  full/<key>.<ext>   the original pixels, never re-compressed with loss:
                     JPG and PNG are copied byte for byte (browsers show them as they are);
                     BMP and TIFF become lossless WebP, checked pixel for pixel against the original.
  preview/<key>.webp a 1600 px copy shown only while the full image loads
  thumb/<key>.webp   a 320 px copy for the thumbnail strip

Blinding: annotators must not learn AIDA's labels. AIDA numbers its samples in label order
(e.g. samples 1-5 are all Centriole), so the portal never shows AIDA numbers or file names.
Each sample gets a random code (S-0001...) and each image a random key. The link back to
AIDA is written only to private/key_map.csv, which stays on this laptop.

Usage:
  python scripts/prepare_images.py <aida_folder> <output_folder> [--workers 6] [--limit N]

Re-running skips images whose outputs already exist (the random codes are kept in key_map.csv).
"""
import argparse
import csv
import hashlib
import json
import os
import random
import re
import secrets
import shutil
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

from PIL import Image

NAME_RE = re.compile(r"^(\d+)_(\d+)\.(jpe?g|png|bmp|tiff?)$", re.IGNORECASE)
PREVIEW_SIDE = 1600
THUMB_SIDE = 320


def display_mode(im):
    """Mode a browser would show; palette and 16-bit images become RGB, alpha is kept."""
    if im.mode in ("RGB", "RGBA", "L"):
        return im
    if im.mode in ("P", "PA"):
        return im.convert("RGBA" if "transparency" in im.info else "RGB")
    return im.convert("RGB")


def scaled(im, side):
    im = im.copy()
    im.thumbnail((side, side), Image.LANCZOS)
    return im


def process(src_path, out_dir, key):
    ext = os.path.splitext(src_path)[1].lower()
    with Image.open(src_path) as im:
        im.load()
        w, h = im.size
        shown = display_mode(im)

        if ext in (".jpg", ".jpeg", ".png"):
            full_ext = ".jpg" if ext in (".jpg", ".jpeg") else ".png"
            full_path = os.path.join(out_dir, "full", key + full_ext)
            if not os.path.exists(full_path):
                shutil.copyfile(src_path, full_path)
            method = "copied"
        else:
            full_ext = ".webp"
            full_path = os.path.join(out_dir, "full", key + full_ext)
            if not os.path.exists(full_path):
                tmp = full_path + ".tmp"
                shown.save(tmp, "WEBP", lossless=True, quality=100, method=4, exact=True)
                with Image.open(tmp) as back:
                    back.load()
                    back = back.convert(shown.mode)
                    if back.tobytes() != shown.tobytes():
                        os.remove(tmp)
                        raise RuntimeError(f"lossless check failed for {src_path}")
                os.replace(tmp, full_path)
            method = "lossless-webp"

        rgb = shown.convert("RGB")
        prev_path = os.path.join(out_dir, "preview", key + ".webp")
        if not os.path.exists(prev_path):
            scaled(rgb, PREVIEW_SIDE).save(prev_path, "WEBP", quality=90, method=4)
        thumb_path = os.path.join(out_dir, "thumb", key + ".webp")
        if not os.path.exists(thumb_path):
            scaled(rgb, THUMB_SIDE).save(thumb_path, "WEBP", quality=82, method=4)

    return {
        "full": "full/" + key + full_ext,
        "preview": "preview/" + key + ".webp",
        "thumb": "thumb/" + key + ".webp",
        "width": w,
        "height": h,
        "bytes": os.path.getsize(full_path),
        "method": method,
    }


def load_key_map(path):
    if not os.path.exists(path):
        return {}
    with open(path, newline="", encoding="utf-8") as f:
        return {r["original_file"]: r for r in csv.DictReader(f)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("aida_dir")
    ap.add_argument("out_dir")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    ap.add_argument("--limit", type=int, default=0, help="only the first N samples (for testing)")
    a = ap.parse_args()

    for sub in ("full", "preview", "thumb", "private"):
        os.makedirs(os.path.join(a.out_dir, sub), exist_ok=True)
    map_path = os.path.join(a.out_dir, "private", "key_map.csv")
    old = load_key_map(map_path)

    files = {}
    skipped = []
    for name in os.listdir(a.aida_dir):
        m = NAME_RE.match(name)
        if not m:
            if os.path.isfile(os.path.join(a.aida_dir, name)) and name.lower() != "desktop.ini":
                skipped.append(name)
            continue
        files.setdefault(int(m.group(1)), []).append((int(m.group(2)), name))

    sample_ids = sorted(files)
    if a.limit:
        sample_ids = sample_ids[: a.limit]

    # Random sample codes, stable across re-runs.
    used_codes = {r["sample_code"] for r in old.values()}
    code_of = {}
    for r in old.values():
        code_of[int(r["aida_sample"])] = r["sample_code"]
    pool = [f"S-{i:04d}" for i in range(1, 10000) if f"S-{i:04d}" not in used_codes]
    random.SystemRandom().shuffle(pool)
    for sid in sample_ids:
        if sid not in code_of:
            code_of[sid] = pool.pop()

    jobs = []
    for sid in sample_ids:
        for idx, name in sorted(files[sid]):
            key = old[name]["image_key"] if name in old else secrets.token_hex(8)
            jobs.append((sid, idx, name, key))

    print(f"{len(sample_ids)} samples, {len(jobs)} images, {a.workers} workers", flush=True)
    t0 = time.time()
    results = {}
    errors = []
    with ProcessPoolExecutor(max_workers=a.workers) as ex:
        fut = {ex.submit(process, os.path.join(a.aida_dir, n), a.out_dir, k): (s, i, n, k) for s, i, n, k in jobs}
        for done, f in enumerate(as_completed(fut), 1):
            s, i, n, k = fut[f]
            try:
                results[n] = f.result()
            except Exception as e:  # keep going, report at the end
                errors.append((n, repr(e)))
            if done % 50 == 0 or done == len(jobs):
                el = time.time() - t0
                print(f"{done}/{len(jobs)} done, {el:.0f}s elapsed, ~{el / done * (len(jobs) - done):.0f}s left", flush=True)

    # Private map (AIDA id <-> codes). Never uploaded.
    with open(map_path, "w", newline="", encoding="utf-8") as f:
        wr = csv.writer(f)
        wr.writerow(["sample_code", "aida_sample", "image_index", "original_file", "image_key"])
        for s, i, n, k in sorted(jobs, key=lambda j: (code_of[j[0]], j[1])):
            wr.writerow([code_of[s], s, i, n, k])

    # Public manifest: codes, keys and sizes only. Samples sorted by code (which is random).
    samples = []
    for sid in sample_ids:
        imgs = []
        for s, i, n, k in jobs:
            if s == sid and n in results:
                r = results[n]
                imgs.append({"key": k, "full": r["full"], "preview": r["preview"], "thumb": r["thumb"],
                             "width": r["width"], "height": r["height"], "bytes": r["bytes"]})
        if imgs:
            samples.append({"code": code_of[sid], "images": imgs})
    samples.sort(key=lambda x: x["code"])
    manifest = {
        "dataset": "AIDA HEp-2 (public)",
        "version": hashlib.sha256(json.dumps(samples, sort_keys=True).encode()).hexdigest()[:12],
        "sampleCount": len(samples),
        "imageCount": sum(len(x["images"]) for x in samples),
        "samples": samples,
    }
    with open(os.path.join(a.out_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, separators=(",", ":"))

    total = sum(r["bytes"] for r in results.values())
    print(f"\nmanifest: {manifest['sampleCount']} samples, {manifest['imageCount']} images, full set {total / 1e9:.2f} GB")
    print(f"methods: {dict((m, sum(1 for r in results.values() if r['method'] == m)) for m in ('copied', 'lossless-webp'))}")
    if skipped:
        print(f"skipped (name not N_M.ext): {skipped}")
    if errors:
        print(f"ERRORS ({len(errors)}):")
        for n, e in errors:
            print("  ", n, e)
        sys.exit(1)


if __name__ == "__main__":
    main()
