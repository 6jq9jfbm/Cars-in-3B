#!/usr/bin/env python3
"""
Stamp a unified cache-busting query string (?v=<version>) onto all ES module
imports across src/**/*.js, manifest URLs in assets.js / models.js, and
entry module/CSS links in index.html.

Usage:
    python scripts/bump_asset_version.py 0.3.2
"""

import pathlib
import re
import sys


def write_lf(path: pathlib.Path, content: str) -> None:
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)


def bump_version(version: str) -> None:
    root = pathlib.Path(__file__).resolve().parent.parent
    src_dir = root / "src"
    index_html = root / "index.html"
    assets_js = src_dir / "data" / "assets.js"
    models_js = src_dir / "data" / "models.js"

    # 1. Stamp all ES module import/export specifiers in src/**/*.js
    import_re = re.compile(
        r"((?:from|import)\s+|import\s*\(\s*)(['\"])(\.{1,2}/[^'\"]+?\.js)(?:\?v=[^'\"]*)?(\2)"
    )

    js_files = sorted(src_dir.rglob("*.js"))
    total_specifiers = 0
    touched_js = 0

    for f in js_files:
        orig = f.read_text(encoding="utf-8")

        def repl(m: re.Match) -> str:
            nonlocal total_specifiers
            total_specifiers += 1
            return f"{m.group(1)}{m.group(2)}{m.group(3)}?v={version}{m.group(4)}"

        updated = import_re.sub(repl, orig)
        if updated != orig:
            write_lf(f, updated)
            touched_js += 1

    # 2. Stamp manifest URLs in src/data/assets.js and src/data/models.js
    if assets_js.exists():
        txt = assets_js.read_text(encoding="utf-8")
        updated = re.sub(
            r"(['\"])(\./assetManifest\.json)(?:\?v=[^'\"]*)?(\1)",
            rf"\1\2?v={version}\3",
            txt,
        )
        if updated != txt:
            write_lf(assets_js, updated)

    if models_js.exists():
        txt = models_js.read_text(encoding="utf-8")
        updated = re.sub(
            r"(['\"])(\./models/manifest\.json)(?:\?v=[^'\"]*)?(\1)",
            rf"\1\2?v={version}\3",
            txt,
        )
        if updated != txt:
            write_lf(models_js, updated)

    # 3. Stamp entry script and CSS links in index.html
    html = index_html.read_text(encoding="utf-8")
    updated_html = re.sub(
        r"(\./src/main\.js)(?:\?v=[^'\"]*)?",
        rf"\1?v={version}",
        html,
    )
    updated_html = re.sub(
        r"(\./styles/(?:tokens|layout|pack|card)\.css)(?:\?v=[^'\"]*)?",
        rf"\1?v={version}",
        updated_html,
    )
    if updated_html != html:
        write_lf(index_html, updated_html)

    # 4. Self-verification: assert 100% of .js imports in src/ carry ?v=<version>
    verify_re = re.compile(
        r"(?:from\s+|import\s+|import\s*\(\s*)(['\"])(\.{1,2}/[^'\"]+?\.js(?:\?[^'\"]*)?)\1"
    )
    unversioned = []
    mismatched = []
    verified_count = 0
    expected_suffix = f"?v={version}"

    for f in js_files:
        txt = f.read_text(encoding="utf-8")
        for m in verify_re.finditer(txt):
            spec = m.group(2)
            verified_count += 1
            if "?" not in spec:
                unversioned.append(f"{f.relative_to(root).as_posix()}: {spec}")
            elif not spec.endswith(expected_suffix):
                mismatched.append(f"{f.relative_to(root).as_posix()}: {spec}")

    if unversioned or mismatched:
        print("ERROR: Module version verification failed!", file=sys.stderr)
        for item in unversioned:
            print(f"  UNVERSIONED: {item}", file=sys.stderr)
        for item in mismatched:
            print(f"  MISMATCHED: {item}", file=sys.stderr)
        sys.exit(1)

    print(
        f"Stamped ?v={version} across {verified_count} JS specifiers "
        f"({touched_js} JS files updated), manifests, and index.html."
    )


if __name__ == "__main__":
    if len(sys.argv) != 2 or not sys.argv[1].strip():
        print("Usage: python scripts/bump_asset_version.py <version>", file=sys.stderr)
        sys.exit(2)
    bump_version(sys.argv[1].strip())
