#!/usr/bin/env python3
"""Build a Bilibili Toy static package for the Cars // 3B project.

The project is zero-build (plain ES modules + CSS), so "building" for Toy
means picking the runtime files only and zipping them with index.html at the
package root.

What gets copied:
  index.html
  src/**            (*.js, *.json)
  styles/**         (*.css)
  public/assets/**  (*.webp, *.png, *.jpg, *.jpeg, *.svg)

What gets excluded:
  public/assets/cars/_previews/   pipeline artifacts only (7 MB of PNG)
  raw/, scripts/, docs, _shot/, .git, dist/ ...

Usage:
  python scripts/build_toy_package.py
  python scripts/build_toy_package.py --no-zip
  python scripts/build_toy_package.py --slim --slim-quality 72 --slim-max-width 640
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "dist" / "toy"

INCLUDE_FILES = ["index.html"]
INCLUDE_DIRS = ["src", "styles", "public/assets"]
EXCLUDE_DIRS = {"__pycache__", "__MACOSX", ".git", "node_modules", "_previews"}
EXCLUDE_NAMES = {".DS_Store", "Thumbs.db", "toy.yaml"}
EXTS = {".js", ".mjs", ".json", ".css", ".html", ".webp", ".png", ".jpg", ".jpeg", ".svg"}


def project_version() -> str:
    html = (ROOT / "index.html").read_text(encoding="utf-8", errors="ignore")
    m = re.search(r"\?v=([0-9][0-9A-Za-z.\-]*)", html)
    return m.group(1) if m else "0.0.0"


def collect(out: Path) -> list[tuple[Path, Path]]:
    """Return [(source, destination)] for every runtime file."""
    out.mkdir(parents=True, exist_ok=True)
    pairs: list[tuple[Path, Path]] = []
    for rel in INCLUDE_FILES:
        src = ROOT / rel
        if src.exists():
            pairs.append((src, out / rel))
    for rel_dir in INCLUDE_DIRS:
        base = ROOT / rel_dir
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file():
                continue
            rel_parts = path.relative_to(ROOT).parts
            if any(p in EXCLUDE_DIRS for p in rel_parts):
                continue
            if path.name in EXCLUDE_NAMES:
                continue
            if path.suffix.lower() not in EXTS:
                continue
            pairs.append((path, out / path.relative_to(ROOT)))
    return pairs


def slim_image(src: Path, dst: Path, quality: int, max_width: int) -> None:
    from PIL import Image

    with Image.open(src) as im:
        im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
        if max_width and im.width > max_width:
            ratio = max_width / im.width
            im = im.resize((max_width, max(1, round(im.height * ratio))), Image.LANCZOS)
        if src.suffix.lower() == ".webp":
            im.save(dst, "WEBP", quality=quality, method=6)
        else:
            im.save(dst)


def build(out: Path, do_zip: bool, slim: bool, quality: int, max_width: int) -> dict:
    if out.exists():
        shutil.rmtree(out)
    pairs = collect(out)
    total = 0
    groups: dict[str, dict] = {}
    largest: list[tuple[int, str]] = []
    slimmed = 0
    saved = 0

    for src, dst in pairs:
        dst.parent.mkdir(parents=True, exist_ok=True)
        src_bytes = src.stat().st_size
        if slim and src.suffix.lower() in {".webp", ".png", ".jpg", ".jpeg"}:
            slim_image(src, dst, quality, max_width)
            slimmed += 1
            saved += src_bytes - dst.stat().st_size
        else:
            shutil.copy2(src, dst)
        size = dst.stat().st_size
        total += size
        top = src.relative_to(ROOT).parts[0]
        g = groups.setdefault(top, {"files": 0, "bytes": 0})
        g["files"] += 1
        g["bytes"] += size
        largest.append((size, str(src.relative_to(ROOT)).replace("\\", "/")))

    largest.sort(reverse=True)
    report = {
        "version": project_version(),
        "out": str(out),
        "files": len(pairs),
        "bytes": total,
        "groups": {k: {"files": v["files"], "bytes": v["bytes"]} for k, v in sorted(groups.items())},
        "largest": [{"file": f, "bytes": b} for b, f in largest[:12]],
        "slim": {"enabled": slim, "images": slimmed, "saved_bytes": max(0, saved)},
    }

    zip_path = None
    if do_zip:
        zip_path = out.parent / f"cars3b-toy-{report['version']}.zip"
        if zip_path.exists():
            zip_path.unlink()
        files = sorted(p for p in out.rglob("*") if p.is_file())
        index = [p for p in files if p.name == "index.html" and p.parent == out]
        files = index + [p for p in files if p not in index]
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for path in files:
                zf.write(path, str(path.relative_to(out)).replace("\\", "/"))
        report["zip"] = {"path": str(zip_path), "bytes": zip_path.stat().st_size}

    report_path = out.parent / "toy-package-report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    report["report_path"] = str(report_path)
    return report


def main() -> int:
    ap = argparse.ArgumentParser(description="Build the Cars // 3B Bilibili Toy package")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="output directory (default: dist/toy)")
    ap.add_argument("--no-zip", action="store_true", help="skip zip creation")
    ap.add_argument("--slim", action="store_true", help="re-encode images smaller")
    ap.add_argument("--slim-quality", type=int, default=74)
    ap.add_argument("--slim-max-width", type=int, default=640)
    args = ap.parse_args()

    out = Path(args.out).resolve()
    report = build(out, not args.no_zip, args.slim, args.slim_quality, args.slim_max_width)

    mb = report["bytes"] / 1024 / 1024
    print(f"Toy package v{report['version']}  files={report['files']}  raw={mb:.2f} MB")
    for name, g in report["groups"].items():
        print(f"  {name:<16} {g['files']:>5} files  {g['bytes']/1024/1024:>7.2f} MB")
    if report["slim"]["enabled"]:
        print(f"  slim: {report['slim']['images']} images re-encoded, saved {report['slim']['saved_bytes']/1024/1024:.2f} MB")
    print("  largest:")
    for item in report["largest"][:8]:
        print(f"    {item['bytes']/1024:>8.1f} KB  {item['file']}")
    if "zip" in report:
        print(f"  zip: {report['zip']['path']}  ({report['zip']['bytes']/1024/1024:.2f} MB)")
    print(f"  report: {report['report_path']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
