#!/usr/bin/env python3
"""Build Copy Contact Info for Firefox/Waterfox (.xpi) and Edge/Chrome (.zip). Standard library only."""
from pathlib import Path
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parent
manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))

if manifest.get("manifest_version") != 2:
    raise SystemExit("ERROR: expected Manifest V2")
gecko = manifest.get("browser_specific_settings", {}).get("gecko", {})
if not gecko.get("id"):
    raise SystemExit("ERROR: missing Gecko extension ID")
if gecko.get("data_collection_permissions") != {"required": ["none"]}:
    raise SystemExit("ERROR: expected data_collection_permissions.required=[\"none\"]")

version = manifest["version"]
FILES = [Path("manifest.json"), Path("background.js"), Path("detect.js"), Path("content.js")]
FILES += [Path(p) for p in sorted(manifest["icons"].values())]
FILES += sorted(Path("icons").glob("menu-*.png"), key=str)  # per-type context-menu icons used by background.js

# every file the manifest points at must be packaged
referenced = set(manifest["background"]["scripts"]) | set(manifest["icons"].values())
for cs in manifest.get("content_scripts", []):
    referenced |= set(cs.get("js", []))
missing = [p for p in referenced if Path(p) not in FILES]
if missing:
    raise SystemExit("ERROR: manifest references unpackaged file(s): " + ", ".join(sorted(missing)))
absent = [str(p) for p in FILES if not (ROOT / p).is_file()]
if absent:
    raise SystemExit("ERROR: missing required file(s): " + ", ".join(absent))

out_dir = ROOT / "dist"
out_dir.mkdir(exist_ok=True)
out = out_dir / f"CopyContactInfo-{version}.xpi"
if out.exists():
    out.unlink()

with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for rel in FILES:
        zf.write(ROOT / rel, rel.as_posix())

with zipfile.ZipFile(out) as zf:
    if json.loads(zf.read("manifest.json").decode("utf-8")) != manifest:
        raise SystemExit("ERROR: packaged manifest differs from source manifest")

print(f"Built: {out}")
print(f"SHA-256: {hashlib.sha256(out.read_bytes()).hexdigest()}")


# ---------------------------------------------------------------- Edge / Chrome (Manifest V3)
edge_manifest = json.loads((ROOT / "edge" / "manifest.json").read_text(encoding="utf-8"))
if edge_manifest.get("manifest_version") != 3:
    raise SystemExit("ERROR: edge/manifest.json should be Manifest V3")
if edge_manifest["version"] != version:
    raise SystemExit(f"ERROR: version mismatch: manifest.json {version} vs edge/manifest.json {edge_manifest['version']}")

# (source path, path inside the package)
EDGE_FILES = [
    (Path("edge/manifest.json"), "manifest.json"),
    (Path("edge/background.js"), "background.js"),
    (Path("edge/offscreen.html"), "offscreen.html"),
    (Path("edge/offscreen.js"), "offscreen.js"),
    (Path("detect.js"), "detect.js"),
    (Path("content.js"), "content.js"),
]
EDGE_FILES += [(Path(p), p) for p in sorted(edge_manifest["icons"].values())]

packaged = {dst for _, dst in EDGE_FILES}
referenced = {edge_manifest["background"]["service_worker"]} | set(edge_manifest["icons"].values())
for cs in edge_manifest.get("content_scripts", []):
    referenced |= set(cs.get("js", []))
missing = sorted(referenced - packaged)
if missing:
    raise SystemExit("ERROR: edge manifest references unpackaged file(s): " + ", ".join(missing))
absent = [str(src) for src, _ in EDGE_FILES if not (ROOT / src).is_file()]
if absent:
    raise SystemExit("ERROR: missing required Edge file(s): " + ", ".join(absent))

edge_out = out_dir / f"CopyContactInfo-Edge-{version}.zip"
if edge_out.exists():
    edge_out.unlink()
with zipfile.ZipFile(edge_out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for src, dst in EDGE_FILES:
        zf.write(ROOT / src, dst)

print(f"Built: {edge_out}")
print(f"SHA-256: {hashlib.sha256(edge_out.read_bytes()).hexdigest()}")
