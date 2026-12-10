#!/usr/bin/env python3
"""Build the release asset package.zip.

Only runtime files and the files required by the bazaar listing are included:

    widget.json, index.html, app.js, builtin-data.js,
    icon.png, preview.png, README.md, README_en_US.md

The README copies inside the package have their screenshot sections removed,
because the screenshots live in the repository only (the bazaar market page
loads README images from the repo via CDN). This keeps the installed package
small and avoids broken image links in the locally installed docs.
"""

from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "package.zip"

RUNTIME_FILES = [
    "widget.json",
    "index.html",
    "app.js",
    "builtin-data.js",
    "icon.png",
    "preview.png",
]


def strip_section(text: str, header: str) -> str:
    """Remove a level-2 section (header line up to the next level-2 header)."""
    lines = text.splitlines(keepends=True)
    out = []
    skipping = False
    for line in lines:
        if line.strip() == header:
            skipping = True
            continue
        if skipping and line.startswith("## "):
            skipping = False
        if not skipping:
            out.append(line)
    # collapse leading blank runs left behind by a removed section
    return "".join(out).replace("\n\n\n", "\n\n")


def main() -> int:
    readme = strip_section((ROOT / "README.md").read_text(encoding="utf-8"), "## 界面预览")
    readme_en = strip_section(
        (ROOT / "README_en_US.md").read_text(encoding="utf-8"), "## Screenshots"
    )

    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in RUNTIME_FILES:
            z.write(ROOT / name, name)
        z.writestr("README.md", readme)
        z.writestr("README_en_US.md", readme_en)

    with zipfile.ZipFile(OUT) as z:
        print(f"{OUT.name}: {OUT.stat().st_size} bytes")
        for info in z.infolist():
            print(f"  {info.filename}  {info.file_size}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
