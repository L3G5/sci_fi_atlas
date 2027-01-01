#!/usr/bin/env python3
"""Refresh the offline cache manifest and optionally produce a single portable file."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "docs"


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")


def static_assets():
    paths = {"index.html", "privacy.html", "manifest.webmanifest", "icon.svg",
             "icon-192.png", "icon-512.png", "assets/fflate.js", "data/catalogue.json"}
    for pattern in ("app/*.js", "app/*.css", "assets/fonts/*.woff2"):
        paths.update(p.relative_to(SITE).as_posix() for p in SITE.glob(pattern))
    meta = json.loads((SITE / "data/catalogue.json").read_bytes())
    paths.update("data/" + name for name in meta["map"] + meta["volumes"])
    return sorted(paths)


def worker():
    template = (ROOT / "tools/worker.js").read_text(encoding="utf8")
    files = static_assets()
    version = hashlib.sha256(template.encode())
    for name in files:
        version.update(name.encode())
        version.update(hashlib.sha256((SITE / name).read_bytes()).digest())
    return (template.replace("__VERSION__", version.hexdigest()[:20])
                    .replace("__ASSETS__", json.dumps(files, indent=2)))


def portable(target):
    html = (SITE / "index.html").read_text(encoding="utf8")

    def style(match):
        css = (SITE / match[1]).read_text(encoding="utf8")
        for name in ["display", "mono", "ui"]:
            file = f"assets/fonts/{name}.woff2"
            css = css.replace("../" + file, "data:font/woff2;base64," + encoded(SITE / file))
        return "<style>\n" + css + "\n</style>"

    def script(match):
        source = (SITE / match[1]).read_text(encoding="utf8")
        if "</script" in source.lower():
            raise ValueError(f"Embedded script closing tag in {match[1]}")
        return "<script>\n" + source + "\n</script>"

    html = re.sub(r'<link rel="(?:manifest|apple-touch-icon)" [^>]+>', "", html)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, html)
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)
    manifest = json.loads((SITE / "data/catalogue.json").read_bytes())
    data = {"manifest": manifest, "files": {n: encoded(SITE / "data" / n) for n in manifest["sizes"]}}
    packed = json.dumps(data, ensure_ascii=True, separators=(",", ":"))
    html = html.replace("<!-- inline-data -->", "<script>globalThis.ATLAS_DATA=" + packed + ";</script>")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf8")
    print(f"Standalone reader {target} ({target.stat().st_size/1e6:.2f} MB)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if the checked-in worker is stale")
    parser.add_argument("--standalone", type=Path, metavar="HTML", help="also build the offline edition")
    args = parser.parse_args()
    path = SITE / "worker.js"
    content = worker()
    if args.check:
        if path.read_text(encoding="utf8") != content:
            raise SystemExit("Offline worker is stale. Run python3 tools/site.py")
        print(f"Offline cache manifest verified ({len(static_assets())} files).")
    else:
        path.write_text(content, encoding="utf8")
    if args.standalone:
        portable(args.standalone)


if __name__ == "__main__":
    main()
