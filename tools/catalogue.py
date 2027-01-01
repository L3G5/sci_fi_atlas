#!/usr/bin/env python3
"""Compile or extract the Atlas's two original data sets. Python 3.10+, offline."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "data"
LIMIT = 384 * 1024
GRAPH = ("near", "across", "pos", "importance", "chronicle")
PROSE = ("plot", "extra")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def read(path):
    return json.loads(path.read_bytes())


def checked_index(rows):
    result = {w["id"]: i for i, w in enumerate(rows)}
    if len(rows) != len(result):
        raise ValueError("Duplicate id")
    return result


def pack(source):
    base = source / "data"
    edition = source / "expanded" / "data"
    works, standard = (read(p / "works.json") for p in (edition, base))
    for same in ("archive", "themes", "guides"):
        if read(base / f"{same}.json") != read(edition / f"{same}.json"):
            raise ValueError(f"Editions disagree about {same}")
    archive = read(edition / "archive.json")
    refs = checked_index(works)
    checked_index(archive)
    ids = checked_index(standard)
    if set(ids) != {w["id"] for w in works if w.get("essay")}:
        raise ValueError("The set of works with close readings has changed")

    # Keep the genuine second graph. Its coordinates and neighbors differ
    # from those of the same books on the expanded map.
    small = {}
    for work in standard:
        full = works[refs[work["id"]]]
        for key in (work.keys() | full.keys()) - set(GRAPH):
            if work.get(key) != full.get(key):
                raise ValueError(f"Conflicting metadata for {work['id']} / {key}")
        small[work["id"]] = {key: work[key] for key in GRAPH if key in work}

    # Bounded independent volumes keep the initial map light. A direct link
    # needs the map and at most one volume, even for a long plot.
    files = {}
    volumes = []
    current = {}

    def store(kind, data):
        digest = hashlib.sha256(data).hexdigest()
        name = f"{kind}-{digest[:16]}.bin"
        files[name] = data
        return name

    def flush(rows):
        compressed = gzip.compress(encode(rows), compresslevel=8, mtime=0)
        if len(compressed) > LIMIT and len(rows) > 1:
            middle = len(rows) // 2
            pairs = list(rows.items())
            flush(dict(pairs[:middle]))
            flush(dict(pairs[middle:]))
            return
        for key in rows:
            works[refs[key]]["volume"] = len(volumes)
        volumes.append(store("text", compressed))

    for work in works:
        part = {k: work.pop(k) for k in PROSE if k in work}
        current[work["id"]] = part
        extra = part.get("extra", {})
        work["features"] = [k for k in ("otherPlots", "adapt", "impact", "reviews") if extra.get(k)]
        if len(current) >= 100:
            flush(current)
            current = {}
    if current:
        flush(current)
    assets = ROOT / "docs" / "assets"
    meta = dict(
        guides=read(edition / "guides.json"), works=works, archive=archive,
        clusters=read(edition / "themes.json"), standard=small,
        license={f.name.removesuffix("-LICENSE.txt"): f.read_text(encoding="utf8")
                 for f in sorted(assets.rglob("*.txt"))},
    )
    data = gzip.compress(encode(meta), compresslevel=8, mtime=0)
    pieces = [store("map", data[n:n + LIMIT]) for n in range(0, len(data), LIMIT)]
    manifest = dict(version=1, map=pieces, volumes=volumes, sizes={k: len(v) for k, v in files.items()})
    DATA.mkdir(parents=True, exist_ok=True)
    for name, chunk in files.items():
        (DATA / name).write_bytes(chunk)
    (DATA / "catalogue.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8")
    for name in DATA.glob("*.bin"):
        if re.fullmatch(r"(?:text|map)-[a-f0-9]{16}\.bin", name.name) and name.name not in files:
            name.unlink()
    (DATA / "attribution.csv.gz").write_bytes(
        gzip.compress((edition / "attribution.csv").read_bytes(), compresslevel=8, mtime=0)
    )
    print(f"{len(works):,} works, {len(small):,} readings. "
          f"Map {len(data)/1e6:.2f} MB, {len(volumes)} text volumes. "
          f"Total {sum(map(len, files.values()))/1e6:.2f} MB.")


def unpack():
    manifest = read(DATA / "catalogue.json")
    if manifest["version"] != 1:
        raise ValueError("Unknown catalogue schema")

    def chunk(name):
        if not re.fullmatch(r"(?:text|map)-[a-f0-9]{16}\.bin", name):
            raise ValueError("Invalid volume path")
        data = (DATA / name).read_bytes()
        if len(data) != manifest["sizes"][name] or hashlib.sha256(data).hexdigest()[:16] != name[-20:-4]:
            raise ValueError(f"Damaged file {name}")
        return data

    meta = json.loads(gzip.decompress(b"".join(map(chunk, manifest["map"]))))
    parts = [json.loads(gzip.decompress(chunk(n))) for n in manifest["volumes"]]
    for work in meta["works"]:
        part = parts[work.pop("volume")].pop(work["id"])
        del work["features"]
        work.update(part)
    if any(parts):
        raise ValueError("Unused texts in catalogue")
    refs = checked_index(meta["works"])
    standard = []
    for key, fields in meta.pop("standard").items():
        work = {k: v for k, v in meta["works"][refs[key]].items() if k not in GRAPH}
        standard.append({**work, **fields})
    return meta, standard


def check(source=None, destination=None):
    meta, standard = unpack()
    archive = meta["archive"]
    records = checked_index(archive)
    for path, works in (("data", standard), ("expanded/data", meta["works"])):
        refs = checked_index(works)
        for w in works:
            if not (re.fullmatch("[0-9a-f]{11}", w["id"]) and w["plot"].strip() and
                    w["near"] and w["sources"] and w["cluster"] in meta["clusters"]):
                raise ValueError(f"Incomplete record {w['id']}")
            for k in ("near", "across"):
                for dest, _ in w[k]:
                    if dest not in refs:
                        raise ValueError(f"Broken graph edge at {w['id']}")
            for h in w.get("chronicle", []):
                if h.get("work") and h["work"] not in refs:
                    raise ValueError(f"Broken historical connection at {w['id']}")
            if any(a not in records for a in w.get("mentions", [])):
                raise ValueError(f"Broken source at {w['id']}")
        for a in archive:
            for target in [a["work"]] if a.get("work") else a.get("members", []):
                if target not in refs:
                    raise ValueError(f"Unresolved source for {a['title']}")
        payload = dict(works=works, archive=archive, guides=meta["guides"], themes=meta["clusters"])
        for key, value in payload.items():
            file = Path(path) / (key + ".json")
            if source and value != read(source / file):
                raise ValueError(f"Round trip failed for {file}")
            if destination:
                (destination / path).mkdir(parents=True, exist_ok=True)
                (destination / file).write_bytes(encode(value))
        print(f"Verified {len(works):,} works, {len(records):,} source records ({path}).")
    credit = Path("expanded/data/attribution.csv")
    attribution = gzip.decompress((DATA / "attribution.csv.gz").read_bytes())
    if source and attribution != (source / credit).read_bytes():
        raise ValueError("Attribution mismatch")
    if destination:
        (destination / credit).write_bytes(attribution)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", type=Path, help="reader distribution with data and expanded/data")
    parser.add_argument("--extract", type=Path, help="write editable JSON for both editions and the attribution table")
    args = parser.parse_args()
    if args.pack:
        pack(args.pack)
    check(args.pack, args.extract)
