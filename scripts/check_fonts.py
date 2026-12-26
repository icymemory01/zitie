from __future__ import annotations

import glob
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".tooling" / "python"))

from fontTools.ttLib import TTFont  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / ".tooling" / "fonts" / "node_modules" / "@expo-google-fonts"
FONTS = [
    "ma-shan-zheng",
    "long-cang",
    "liu-jian-mao-cao",
    "zhi-mang-xing",
    "zcool-xiaowei",
    "zcool-qingke-huangyou",
    "zcool-kuaile",
    "noto-serif-sc",
    "noto-sans-sc",
    "lxgw-wenkai-tc",
]
CHARS = "一二三十人大木山水火明林心思国同和字秋永见如面"
lines = []
for name in FONTS:
    files = sorted(glob.glob(str(BASE / name / "**" / "*.ttf"), recursive=True))
    regular = [f for f in files if "Regular" in f or "-Regular" in f]
    font_file = regular[0] if regular else (files[0] if files else None)
    if not font_file:
        lines.append(f"{name}: NO TTF FOUND")
        continue
    font = TTFont(font_file)
    cmap = font.getBestCmap()
    missing = [c for c in CHARS if ord(c) not in cmap]
    lines.append(
        f"{name}: {Path(font_file).name} ({Path(font_file).stat().st_size // 1024} KB), "
        f"glyphs={len(cmap)}, missing={''.join(missing) or '-'}"
    )
(ROOT / "_fontcheck.txt").write_text("\n".join(lines), encoding="utf-8")
print("\n".join(lines))
