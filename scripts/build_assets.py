"""Build self-hosted font subsets, stroke data and licence files.

Run from the repository root:
    python scripts/build_assets.py

The source packages are development-only (see .gitignore);
only small, self-hosted woff2 subsets are committed to the app.
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".tooling" / "python"))

from fontTools import subset  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402

FONT_MODULES = ROOT / ".tooling" / "fonts" / "node_modules"
HANZI_SOURCE = FONT_MODULES / "hanzi-writer-data"
FONT_OUT = ROOT / "src" / "assets" / "fonts"
LICENSE_OUT = ROOT / "public" / "licenses"

# Every glyph that can appear on a writing canvas, a font specimen card,
# or the "见字如面" result specimen. The UI uses a separate subset below.
WRITING_CHARS = "一二三十人大木山水火明林心思国同和字秋永天地上下中文子女日月风雨云电雷雪花草叶星见如面"
HANZI_CHARS = "一二三十人大木山水火明林心思国同和字秋永天地上下中文子女日月风雨云电雷雪花草叶星"
ASCII = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:;!?'-—/·"

# css-family, source module, subset file, human label
FONTS = [
    ("JZ-MaShanZheng", "ma-shan-zheng", "ma-shan-zheng.woff2", "Ma Shan Zheng"),
    ("JZ-LongCang", "long-cang", "long-cang.woff2", "Long Cang"),
    ("JZ-LiuJianMaoCao", "liu-jian-mao-cao", "liu-jian-mao-cao.woff2", "Liu Jian Mao Cao"),
    ("JZ-ZhiMangXing", "zhi-mang-xing", "zhi-mang-xing.woff2", "Zhi Mang Xing"),
    ("JZ-ZCOOLXiaoWei", "zcool-xiaowei", "zcool-xiaowei.woff2", "ZCOOL XiaoWei"),
    (
        "JZ-ZCOOLQingKe",
        "zcool-qingke-huangyou",
        "zcool-qingke-huangyou.woff2",
        "ZCOOL QingKe HuangYou",
    ),
    ("JZ-ZCOOLKuaiLe", "zcool-kuaile", "zcool-kuaile.woff2", "ZCOOL KuaiLe"),
    ("JZ-NotoSerifSC", "noto-serif-sc", "noto-serif-sc.woff2", "Noto Serif SC"),
    ("JZ-NotoSansSC", "noto-sans-sc", "noto-sans-sc.woff2", "Noto Sans SC"),
    ("JZ-LXGWWenKai", "lxgw-wenkai-tc", "lxgw-wenkai.woff2", "LXGW WenKai TC"),
]


def find_font(module: str) -> Path:
    base = FONT_MODULES / "@expo-google-fonts" / module
    candidates = sorted(base.glob("**/*.ttf"))
    regular = [p for p in candidates if "Regular" in p.name]
    if regular:
        return regular[0]
    if candidates:
        return candidates[0]
    raise FileNotFoundError(f"No TTF found for {module}")


def make_subset(source: Path, output: Path, text: str) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.notdef_outline = True
    options.recommended_glyphs = True
    options.drop_tables += ["DSIG"]
    font = TTFont(source)
    missing = [ch for ch in sorted(set(text)) if ord(ch) not in font.getBestCmap() and ch.strip()]
    if missing:
        raise ValueError(f"{source.name} is missing required glyphs: {''.join(missing)}")
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    font.flavor = "woff2"
    output.parent.mkdir(parents=True, exist_ok=True)
    font.save(output)


def collect_ui_text() -> str:
    """Collect every non-ASCII character used by the web UI, including prose.

    Subsetting at the end of the build keeps the self-hosted serif small while
    guaranteeing that new interface copy never falls back to a system font.
    """
    sources: list[Path] = [ROOT / "index.html"]
    for pattern in ("src/**/*.ts", "src/**/*.tsx", "src/**/*.css"):
        sources.extend(ROOT.glob(pattern))
    chars: set[str] = set(ASCII)
    for path in sources:
        if path.suffix == ".css":
            continue
        text = path.read_text(encoding="utf-8")
        chars.update(ch for ch in text if not ch.isspace() or ch == " ")
    # Keep the scene-setting characters and punctuation used in headings.
    chars.update("见字如面，。；：！？「」『』《》〈〉（）【】·—…、～")
    return "".join(sorted(chars))


def main() -> None:
    FONT_OUT.mkdir(parents=True, exist_ok=True)
    LICENSE_OUT.mkdir(parents=True, exist_ok=True)

    writing_text = "".join(dict.fromkeys(WRITING_CHARS))
    for css_family, module, filename, label in FONTS:
        source = find_font(module)
        target = FONT_OUT / filename
        make_subset(source, target, writing_text)
        licence = FONT_MODULES / "@expo-google-fonts" / module / "LICENSE_FONT"
        if not licence.exists():
            licence = FONT_MODULES / "@expo-google-fonts" / module / "LICENSE"
        if licence.exists():
            shutil.copyfile(licence, LICENSE_OUT / f"{filename.replace('.woff2', '')}.txt")
        print(f"font  {label:24} {target.stat().st_size // 1024:>4} KB")

    # Main interface serif: Noto Serif SC regular + semibold.
    ui_text = collect_ui_text()
    for weight, module_weight in (("regular", "400Regular"), ("semibold", "600SemiBold")):
        source = (
            FONT_MODULES
            / "@expo-google-fonts"
            / "noto-serif-sc"
            / module_weight
            / f"NotoSerifSC_{module_weight.replace('Regular', 'Regular').replace('SemiBold', 'SemiBold')}.ttf"
        )
        # The package uses the pattern NotoSerifSC_600SemiBold.ttf.
        if not source.exists():
            source = next((FONT_MODULES / "@expo-google-fonts" / "noto-serif-sc").glob(f"**/*{module_weight}*.ttf"))
        target = FONT_OUT / f"jianzi-serif-{weight}.woff2"
        make_subset(source, target, ui_text)
        print(f"ui    Noto Serif SC {weight:8} {target.stat().st_size // 1024:>4} KB")

    shutil.copyfile(
        FONT_MODULES / "@expo-google-fonts" / "noto-serif-sc" / "LICENSE_FONT",
        LICENSE_OUT / "noto-serif-sc-ui.txt",
    )

    # Stroke order / median data. Only the 40 practice characters are bundled.
    data: dict[str, dict] = {}
    for char in HANZI_CHARS:
        source = HANZI_SOURCE / f"{char}.json"
        payload = json.loads(source.read_text(encoding="utf-8"))
        data[char] = {"strokes": payload["strokes"], "medians": payload["medians"]}
    data_dir = ROOT / "src" / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    (data_dir / "hanzi.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"hanzi {len(data)} characters, {(data_dir / 'hanzi.json').stat().st_size // 1024} KB")

    arphic = HANZI_SOURCE / "ARPHICPL.TXT"
    if arphic.exists():
        shutil.copyfile(arphic, LICENSE_OUT / "arphic-public-license.txt")
    print(f"done  {len(FONTS)} display fonts + 2 UI fonts")


if __name__ == "__main__":
    main()
