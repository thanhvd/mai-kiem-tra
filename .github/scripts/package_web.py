"""Package the web output only, from the repository root."""
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path("apps/game/dist")
output = Path("delivery")
for item in [Path("apps"), Path("apps/game"), root, output]:
    if item.is_symlink():
        raise SystemExit(f"Symlink refused: {item}")
files = []
for item in sorted(root.rglob("*")):
    rel = item.relative_to(root)
    if (item.is_symlink() or any(part.startswith(".") for part in rel.parts)
            or item.suffix.lower() in {".map", ".pem", ".key", ".p12", ".p8", ".jks", ".keystore", ".env"}
            or item.name.lower() in {"google-services.json", "googleservice-info.plist"}):
        raise SystemExit(f"Review forbidden file: {rel}")
    if item.is_file():
        files.append(item)
if root / "index.html" not in files or not (root / "index.html").stat().st_size:
    raise SystemExit("Missing web entry point")
output.mkdir(exist_ok=False)
archive = output / "web.zip"
with ZipFile(archive, "x", ZIP_DEFLATED) as bundle:
    for item in files:
        bundle.write(item, item.relative_to(root).as_posix())
with archive.open("rb") as stream:
    checksum = hashlib.file_digest(stream, "sha256").hexdigest()
(output / "web.zip.sha256").write_text(f"{checksum}  web.zip\n", encoding="ascii")
print(f"{len(files)} files · SHA-256 {checksum}")
