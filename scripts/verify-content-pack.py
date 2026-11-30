#!/usr/bin/env python3
"""Check worksheet references and the offline manifest before merging a release.

Run from the repository root: python3 scripts/verify-content-pack.py
No third-party packages or network connection required.
"""
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
errors = []

def read_json(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))

def check_file(url, context):
    if not isinstance(url, str) or not url.startswith("/") or ".." in url.split("/"):
        errors.append(f"{context}: unsafe path {url!r}")
        return None
    path = ROOT / url.lstrip("/")
    if url.endswith("/"):
        path = path / "index.html"
    if not path.is_file():
        errors.append(f"{context}: missing file {url}")
    return path

pack = read_json("offline-pack.json")
files = pack["files"]
seen = set()
actual_bytes = 0
for url in files:
    if url in seen:
        errors.append(f"offline pack: duplicate {url}")
    seen.add(url)
    if url == "/":
        path = ROOT / "index.html"
    else:
        path = check_file(url, "offline pack")
    if path is not None and path.is_file():
        actual_bytes += path.stat().st_size

if actual_bytes != pack["bytes"]:
    errors.append(f"offline bytes: manifest={pack['bytes']}, files={actual_bytes}")

worksheets = read_json("assets/worksheets.json")
entries = worksheets["worksheets"]
if len(entries) != worksheets["count"]:
    errors.append("worksheet count does not match catalog")
ids = set()
allowed_pdf = re.compile(r"^/print/(?:worksheets/(?:3-4|5-6|7-8|9-10)/worksheet-\\d{2}|(?:ar|en)/(?:arabic-letter-sounds|arabic-letters|arabic-numbers|count-the-stars|english-abc-sheet|english-letters|english-numbers))\\.pdf$")
for item in entries:
    identifier = item.get("id")
    if not identifier or identifier in ids:
        errors.append(f"worksheet ID missing/duplicate: {identifier}")
    ids.add(identifier)
    for field in ("pdfAr", "pdfEn"):
        url = item.get(field)
        if not isinstance(url, str) or not allowed_pdf.fullmatch(url):
            errors.append(f"{identifier}: invalid {field}: {url!r}")
            continue
        check_file(url, identifier)
        if url not in seen:
            errors.append(f"{identifier}: not in offline pack: {url}")

if (ROOT / "stories/catalog.json").is_file():
    stories = read_json("stories/catalog.json")["stories"]
    story_ids = set()
    for story in stories:
        identifier = story["id"]
        if identifier in story_ids:
            errors.append(f"duplicate story: {identifier}")
        story_ids.add(identifier)
        folder = f"/stories/{identifier}/"
        for suffix in ("", "story.json", story["cover"]):
            url = folder + suffix
            check_file(url, identifier)
            if url not in seen:
                errors.append(f"{identifier}: missing from offline pack: {url}")

if errors:
    print("\\n".join("ERROR: " + error for error in errors))
    sys.exit(1)
print(f"OK: {len(entries)} worksheets, {len(files)} offline paths; {actual_bytes} bytes")
