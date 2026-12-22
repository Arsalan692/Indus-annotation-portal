"""Compare the Indus annotations with AIDA's labels, image by image. Laptop only.

Joins three files and writes an Excel workbook to data/analysis/ (git-ignored, never uploaded):
  - the portal's JSON export (Admin -> Download data -> Everything (JSON)),
  - data/web/private/key_map.csv (random sample code + image key -> AIDA file name),
  - AIDA's cleaned labels: ../Model Training/prepared/aida_binary/manifest.csv
    (2,000 images; the 79 images without an unambiguous AIDA label are listed but not scored).

    python -I scripts/join_export.py path/to/ana-annotations_json_....json

What is compared, for every image of every finished sample:
  - Positive / negative: AIDA's label vs "doctors saw staining in any compartment", and AIDA's
    nuclear patterns vs the doctors' ANA result (nuclear row, the Indus rule).
  - Patterns: AIDA's pattern names mapped to the portal's ICAP groups (PATTERN_MAP below), per
    group (both / only AIDA / only doctors, agreement, Cohen's kappa) and per image (exact match,
    overlap). Where both give a finer AC code (e.g. AC-4 vs AC-5), that is compared too.
  - Intensity and the optional estimated titer are listed but not compared: AIDA has neither.
The answer used for an image is its own answer if the doctor gave one, otherwise the sample's.
Images marked Unusable are listed and left out of the scores.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
PORTAL = HERE.parent
KEY_MAP = PORTAL / "data" / "web" / "private" / "key_map.csv"
AIDA_LABELS = PORTAL.parent / "Model Training" / "prepared" / "aida_binary" / "manifest.csv"
OUT_DIR = PORTAL / "data" / "analysis"

COMPARTMENTS = ("nuclear", "cytoplasmic", "mitotic")

# Portal groups compared as one family: AIDA's "CytoplasmicSpeckled" covers ICAP's discrete dots
# (AC-18) as well as speckled (AC-19/20), so a doctor's "Discrete dots" counts as the same family.
FAMILY = {"c-dots": "c-speckled"}

# AIDA pattern name -> (compartment, portal group, AC code or None, other accepted groups, note)
PATTERN_MAP: dict[str, tuple[str, str, str | None, tuple[str, ...], str]] = {
    "NuclearHomogeneous": ("nuclear", "n-homogeneous", "AC-1", (), ""),
    "FineSpeckled": ("nuclear", "n-speckled", "AC-4", (), ""),
    "CoarseSpeckled": ("nuclear", "n-speckled", "AC-5", (), ""),
    "DSF-70": ("nuclear", "n-dfs", "AC-2", (), ""),
    "Centromere": ("nuclear", "n-centromere", "AC-3", (), ""),
    "MultipleNuclearDots": ("nuclear", "n-dots", "AC-6", (), ""),
    "FewNuclearDots": ("nuclear", "n-dots", "AC-7", (), ""),
    "NucleolarHomogeneous": ("nuclear", "n-nucleolar", "AC-8", (), ""),
    "NucleolarClumpy": ("nuclear", "n-nucleolar", "AC-9", (), ""),
    "NucleolarSpeckled": ("nuclear", "n-nucleolar", "AC-10", (), "speckled nucleolar = ICAP punctate"),
    "NuclearMembranous": ("nuclear", "n-envelope", "AC-11", (), "smooth nuclear envelope"),
    "NuclearMembranepores": ("nuclear", "n-envelope", "AC-12", (), "punctate nuclear envelope (pores)"),
    "PCNA(ProliferatingCellNuclearAntigen)": ("nuclear", "n-pleomorphic", "AC-13", (), ""),
    "SCl-70": ("nuclear", "n-topo", "AC-29", (), "anti-Scl-70 = topoisomerase I"),
    "CytoplasmicReticularAMA": ("cytoplasmic", "c-reticular", "AC-21", (), ""),
    "CytoplasmicSpeckled": ("cytoplasmic", "c-speckled", None, (), "AC-18/19/20; discrete dots accepted"),
    "CytolplasmicSpeckled": ("cytoplasmic", "c-speckled", None, (), "AIDA spelling variant"),
    "CytoplasmicFibrillar": ("cytoplasmic", "c-fibrillar", None, (), "AC-15/16/17"),
    "CytoplasmicPolarGolgiLike": ("cytoplasmic", "c-golgi", "AC-22", (), ""),
    "Centriole": ("mitotic", "m-centrosome", "AC-24", (), ""),
    "NUMA-1MSA-1": ("mitotic", "m-numa", "AC-26", (), ""),
    "Midbody(MSA-2)": ("mitotic", "m-bridge", "AC-27", (), "MSA-2 midbody = intercellular bridge"),
    "Tubulin": ("mitotic", "m-spindle", "AC-25", ("c-fibrillar",), "spindle fibres; cytoplasmic fibrillar also accepted"),
}


def family(group: str) -> str:
    return FAMILY.get(group, group)


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def kappa(tp: int, fp: int, fn: int, tn: int) -> float | None:
    n = tp + fp + fn + tn
    if n == 0:
        return None
    po = (tp + tn) / n
    pe = ((tp + fp) * (tp + fn) + (fn + tn) * (fp + tn)) / (n * n)
    return None if pe == 1 else (po - pe) / (1 - pe)


def pct(a: int, b: int) -> float | None:
    return None if b == 0 else a / b


def active(comp: dict) -> list[dict]:
    return comp.get("findings", []) if comp.get("status") == "positive" else []


def applied_answer(data: dict, key: str) -> tuple[dict, str]:
    own = (data.get("imageAnswers") or {}).get(key)
    if own:
        return own, "own answer"
    return {c: data[c] for c in COMPARTMENTS}, "sample answer"


def finding_text(f: dict) -> str:
    code = f.get("code") or ""
    return f"{f['group']}{' ' + code if code else ''}{' ' + f['intensity'] if f.get('intensity') else ''}"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("export", type=Path, help="the portal's JSON export")
    ap.add_argument("--aida", type=Path, default=AIDA_LABELS, help="AIDA's cleaned label table")
    ap.add_argument("--key-map", type=Path, default=KEY_MAP)
    ap.add_argument("--out", type=Path, default=None, help="workbook path (default: data/analysis/aida_comparison_<time>.xlsx)")
    ap.add_argument("--include-drafts", action="store_true", help="also score draft answers")
    args = ap.parse_args()

    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font, PatternFill
        from openpyxl.utils import get_column_letter
    except ImportError:
        print("openpyxl is needed: python -m pip install openpyxl", file=sys.stderr)
        return 2

    export = json.loads(args.export.read_text(encoding="utf-8"))
    if export.get("kind") != "ana-portal-export":
        print("That file is not a portal export (Everything (JSON)).", file=sys.stderr)
        return 2

    key_rows = read_csv(args.key_map)
    by_key = {r["image_key"]: r for r in key_rows}
    aida = {r["filename"].lower(): r for r in read_csv(args.aida)}

    unknown = sorted({p for r in aida.values() for p in r["patterns"].split("_") if p and p not in PATTERN_MAP})
    if unknown:
        print(f"AIDA pattern names without a mapping: {', '.join(unknown)}", file=sys.stderr)
        return 2

    # ---------- one row per image ----------
    images: list[dict] = []
    for s in export["samples"]:
        scored_status = s["status"] == "submitted" or args.include_drafts
        data = s["data"]
        for i, key in enumerate(s["imageKeys"], start=1):
            km = by_key.get(key)
            if km is None or km["sample_code"] != s["sampleCode"]:
                print(f"image {key} of {s['sampleCode']} is not in the key map: wrong export or key map", file=sys.stderr)
                return 2
            label = aida.get(km["original_file"].lower())
            quality = data["imageQuality"].get(key, "good")
            answer, source = applied_answer(data, key)

            doc_groups = {f["group"] for c in COMPARTMENTS for f in active(answer[c])}
            doc_fams = {family(g) for g in doc_groups}
            doc_codes = {family(f["group"]): f.get("code") for c in COMPARTMENTS for f in active(answer[c])}
            any_pos = any(answer[c].get("status") == "positive" for c in COMPARTMENTS)
            nuc = answer["nuclear"]
            ana = "Positive" if nuc.get("status") == "positive" and active(nuc) else ("Negative" if nuc.get("status") == "negative" else "Incomplete")

            row = {
                "sample_code": s["sampleCode"],
                "image_no": i,
                "image_key": key,
                "aida_sample": km["aida_sample"],
                "aida_file": km["original_file"],
                "aida_split": label["split"] if label else "",
                "annotator": s["annotatorName"],
                "status": s["status"],
                "quality": quality,
                "answer_source": source,
                "aida_label": label["label"] if label else "",
                "aida_patterns": label["patterns"].replace("_", ", ") if label else "",
                "doctors_ana": ana,
                "doctors_any_positive": "Positive" if any_pos else "Negative",
                "doctors_findings": "; ".join(f"{c}: {', '.join(finding_text(f) for f in active(answer[c])) or answer[c].get('status') or '-'}" for c in COMPARTMENTS),
                "confidence": data.get("confidence") or "",
                "estimated_titer": ((data.get("titerOther") or "").strip() if data.get("titer") == "other" else data.get("titer")) or "Not given",
            }
            if not scored_status:
                row["scored"] = "no: draft"
            elif label is None:
                row["scored"] = "no: no AIDA label"
            elif quality == "unusable":
                row["scored"] = "no: image unusable"
            elif ana == "Incomplete":
                row["scored"] = "no: answer incomplete"
            else:
                row["scored"] = "yes"

            if label:
                atoms = [p for p in label["patterns"].split("_") if p]
                aida_fams = {family(PATTERN_MAP[a][1]) for a in atoms}
                accepted = {a: {family(PATTERN_MAP[a][1])} | {family(x) for x in PATTERN_MAP[a][3]} for a in atoms}
                found = [a for a in atoms if accepted[a] & doc_fams]
                missed = [a for a in atoms if not accepted[a] & doc_fams]
                allowed = set().union(*accepted.values()) if accepted else set()
                extra = sorted(doc_fams - allowed)
                aida_nuclear = any(PATTERN_MAP[a][0] == "nuclear" for a in atoms)
                row.update(
                    aida_groups=", ".join(sorted(aida_fams)),
                    doctors_groups=", ".join(sorted(doc_fams)),
                    aida_nuclear="Positive" if aida_nuclear else "Negative",
                    agree_label="yes" if (label["label"] == "Positive") == any_pos else "no",
                    agree_nuclear="yes" if aida_nuclear == (ana == "Positive") else "no",
                    patterns_found=", ".join(found),
                    patterns_missed=", ".join(missed),
                    groups_extra=", ".join(extra),
                    exact_match="yes" if not missed and not extra else "no",
                    overlap=round(len(aida_fams & doc_fams) / len(aida_fams | doc_fams), 3) if (aida_fams | doc_fams) else 1.0,
                    _aida_fams=aida_fams,
                    _doc_fams=doc_fams,
                    _codes=[(PATTERN_MAP[a][2], doc_codes.get(family(PATTERN_MAP[a][1]))) for a in found if PATTERN_MAP[a][2]],
                )
            else:
                row.update(doctors_groups=", ".join(sorted(doc_fams)))
            images.append(row)

    scored = [r for r in images if r["scored"] == "yes"]

    # ---------- summary numbers ----------
    def table(rows: list[dict], aida_pos, doc_pos) -> dict:
        tp = sum(1 for r in rows if aida_pos(r) and doc_pos(r))
        fn = sum(1 for r in rows if aida_pos(r) and not doc_pos(r))
        fp = sum(1 for r in rows if not aida_pos(r) and doc_pos(r))
        tn = sum(1 for r in rows if not aida_pos(r) and not doc_pos(r))
        return {"both positive": tp, "AIDA only": fn, "doctors only": fp, "both negative": tn,
                "agreement": pct(tp + tn, len(rows)), "kappa": kappa(tp, fp, fn, tn),
                "doctors find AIDA positives": pct(tp, tp + fn), "doctors confirm AIDA negatives": pct(tn, tn + fp)}

    label_table = table(scored, lambda r: r["aida_label"] == "Positive", lambda r: r["doctors_any_positive"] == "Positive")
    nuclear_table = table(scored, lambda r: r["aida_nuclear"] == "Positive", lambda r: r["doctors_ana"] == "Positive")

    groups = sorted({family(v[1]) for v in PATTERN_MAP.values()} | {f for r in scored for f in r["_doc_fams"]})
    group_rows = []
    for g in groups:
        t = table(scored, lambda r, g=g: g in r["_aida_fams"], lambda r, g=g: g in r["_doc_fams"])
        group_rows.append({"group": g, **t})

    code_pairs = [p for r in scored for p in r["_codes"] if p[1]]
    code_agree = sum(1 for a, d in code_pairs if a == d)
    positives = [r for r in scored if r["aida_label"] == "Positive" and r["doctors_any_positive"] == "Positive"]

    reasons = Counter(r["scored"] for r in images)

    # ---------- per sample ----------
    samples = defaultdict(list)
    for r in images:
        samples[r["sample_code"]].append(r)
    sample_rows = []
    for code, rs in samples.items():
        labels = {r["aida_label"] for r in rs if r["aida_label"]}
        sc = [r for r in rs if r["scored"] == "yes"]
        sample_rows.append({
            "sample_code": code,
            "aida_sample": rs[0]["aida_sample"],
            "annotator": rs[0]["annotator"],
            "status": rs[0]["status"],
            "images": len(rs),
            "images_scored": len(sc),
            "aida_labels": " / ".join(sorted(labels)) or "none",
            "aida_mixed_labels": "yes" if len(labels) > 1 else "",
            "images_own_answer": sum(1 for r in rs if r["answer_source"] == "own answer"),
            "images_label_agree": sum(1 for r in sc if r["agree_label"] == "yes"),
            "images_exact_patterns": sum(1 for r in sc if r["exact_match"] == "yes"),
            "all_images_agree": "yes" if sc and all(r["agree_label"] == "yes" and r["exact_match"] == "yes" for r in sc) else ("" if not sc else "no"),
        })

    # ---------- workbook ----------
    wb = Workbook()
    head_font = Font(bold=True, color="FFFFFF")
    head_fill = PatternFill("solid", fgColor="14213D")
    title_font = Font(bold=True, size=14, color="14213D")
    sub_font = Font(bold=True, size=11, color="14213D")

    def sheet(ws, header: list[str], rows: list[list], widths: dict[int, int] | None = None):
        ws.append(header)
        for c in ws[1]:
            c.font, c.fill = head_font, head_fill
            c.alignment = Alignment(vertical="center", wrap_text=True)
        for r in rows:
            ws.append(r)
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions
        for i, h in enumerate(header, start=1):
            ws.column_dimensions[get_column_letter(i)].width = (widths or {}).get(i, min(max(len(h) + 2, 10), 40))

    ws = wb.active
    ws.title = "Summary"
    ws.column_dimensions["A"].width = 44
    for col in "BCDEFGHI":
        ws.column_dimensions[col].width = 16
    pf = "0.0%"
    ws.append(["Indus annotations vs AIDA labels, image by image"])
    ws["A1"].font = title_font
    ws.append([f"Export of {export['exportedAt'][:16].replace('T', ' ')} UTC · catalogue {export['catalogVersion']} · written {datetime.now():%Y-%m-%d %H:%M}"])
    ws.append([])
    ws.append(["Images"]); ws.cell(ws.max_row, 1).font = sub_font
    ws.append(["Images in the export (finished and draft samples)", len(images)])
    for reason, n in sorted(reasons.items()):
        ws.append([f"  {'scored' if reason == 'yes' else 'not scored, ' + reason[4:]}", n])
    ws.append(["Images with the doctor's own answer (scored)", sum(1 for r in scored if r["answer_source"] == "own answer")])
    ws.append([])

    def write_table(title: str, t: dict, note: str):
        ws.append([title]); ws.cell(ws.max_row, 1).font = sub_font
        ws.append([note]); ws.cell(ws.max_row, 1).font = Font(italic=True, color="5B6577")
        for k in ("both positive", "AIDA only", "doctors only", "both negative"):
            ws.append([f"  {k}", t[k]])
        for k in ("agreement", "doctors find AIDA positives", "doctors confirm AIDA negatives"):
            ws.append([f"  {k}", t[k]])
            if t[k] is not None:
                ws.cell(ws.max_row, 2).number_format = pf
        ws.append(["  Cohen's kappa", None if t["kappa"] is None else round(t["kappa"], 3)])
        ws.append([])

    write_table("Positive / negative: AIDA label vs any staining", label_table,
                "AIDA 'Positive' vs doctors marking any compartment positive (AIDA's label includes cytoplasmic-only and mitotic-only positives).")
    write_table("Nuclear: AIDA nuclear patterns vs doctors' ANA result", nuclear_table,
                "AIDA has a nuclear pattern vs the doctors' ANA result from the nuclear row (Indus rule).")

    ws.append(["Patterns (scored images)"]); ws.cell(ws.max_row, 1).font = sub_font
    ws.append(["  Exact pattern match (same groups, nothing missed or added)", pct(sum(1 for r in scored if r["exact_match"] == "yes"), len(scored))])
    ws.cell(ws.max_row, 2).number_format = pf
    ws.append(["  Exact match among images both call positive", pct(sum(1 for r in positives if r["exact_match"] == "yes"), len(positives))])
    ws.cell(ws.max_row, 2).number_format = pf
    ws.append(["  Average overlap of pattern groups (0 to 1)", round(sum(r["overlap"] for r in scored) / len(scored), 3) if scored else None])
    ws.append(["  Finer AC code agrees (where both gave one)", pct(code_agree, len(code_pairs)), f"{code_agree} of {len(code_pairs)}"])
    ws.cell(ws.max_row, 2).number_format = pf
    ws.append(["  Intensity", "not compared: AIDA has no intensity"])
    ws.append([])

    ws.append(["Per pattern group (scored images)"]); ws.cell(ws.max_row, 1).font = sub_font
    hdr = ["group", "both", "AIDA only", "doctors only", "neither", "agreement", "kappa", "doctors find AIDA's", "AIDA has it"]
    ws.append(hdr)
    for c in ws[ws.max_row]:
        c.font, c.fill = head_font, head_fill
    for g in group_rows:
        aida_n = g["both positive"] + g["AIDA only"]
        ws.append([g["group"], g["both positive"], g["AIDA only"], g["doctors only"], g["both negative"], g["agreement"],
                   None if g["kappa"] is None else round(g["kappa"], 3), g["doctors find AIDA positives"], aida_n])
        for col in (6, 8):
            ws.cell(ws.max_row, col).number_format = pf

    img_cols = ["sample_code", "image_no", "image_key", "aida_sample", "aida_file", "aida_split", "annotator", "status", "quality",
                "answer_source", "scored", "aida_label", "doctors_any_positive", "agree_label", "aida_nuclear", "doctors_ana", "agree_nuclear",
                "aida_patterns", "aida_groups", "doctors_groups", "patterns_found", "patterns_missed", "groups_extra", "exact_match",
                "overlap", "doctors_findings", "confidence", "estimated_titer"]
    sheet(wb.create_sheet("Images"), img_cols, [[r.get(c, "") for c in img_cols] for r in images], {18: 40, 19: 30, 20: 30, 26: 60})

    dis = [r for r in scored if r["agree_label"] == "no" or r["agree_nuclear"] == "no" or r["exact_match"] == "no"]
    sheet(wb.create_sheet("Disagreements"), img_cols, [[r.get(c, "") for c in img_cols] for r in dis], {18: 40, 19: 30, 20: 30, 26: 60})

    s_cols = list(sample_rows[0].keys()) if sample_rows else ["sample_code"]
    sheet(wb.create_sheet("Samples"), s_cols, [[r[c] for c in s_cols] for r in sample_rows])

    m_cols = ["AIDA pattern", "compartment", "portal group", "compared as", "AC code", "also accepted", "note", "AIDA images"]
    counts = Counter(p for r in aida.values() for p in r["patterns"].split("_") if p)
    sheet(wb.create_sheet("Pattern map"), m_cols,
          [[k, v[0], v[1], family(v[1]), v[2] or "", ", ".join(v[3]), v[4], counts.get(k, 0)] for k, v in PATTERN_MAP.items()],
          {1: 38, 7: 44})

    out = args.out or OUT_DIR / f"aida_comparison_{datetime.now():%Y-%m-%d_%H%M}.xlsx"
    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)

    print(f"images: {len(images)}, scored: {len(scored)} ({', '.join(f'{k}: {v}' for k, v in sorted(reasons.items()) if k != 'yes') or 'none excluded'})")
    if scored:
        print(f"positive/negative agreement: {label_table['agreement']:.1%} (kappa {label_table['kappa'] if label_table['kappa'] is None else round(label_table['kappa'], 3)})")
        print(f"nuclear agreement:           {nuclear_table['agreement']:.1%} (kappa {nuclear_table['kappa'] if nuclear_table['kappa'] is None else round(nuclear_table['kappa'], 3)})")
        print(f"exact pattern match:         {sum(1 for r in scored if r['exact_match'] == 'yes') / len(scored):.1%}")
    print(f"disagreements listed: {len(dis)}")
    print(f"workbook: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
