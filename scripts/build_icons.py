"""Generate PWA / favicon icons from the local Noto Serif SC face."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / ".tooling" / "fonts" / "node_modules" / "@expo-google-fonts" / "noto-serif-sc" / "600SemiBold" / "NotoSerifSC_600SemiBold.ttf"
OUT = ROOT / "public" / "icons"
CINNABAR = (173, 58, 45, 255)
CREAM = (255, 246, 233, 255)


def make_icon(size: int, maskable: bool = False) -> Image.Image:
    image = Image.new("RGBA", (size, size), CINNABAR)
    draw = ImageDraw.Draw(image)
    if not maskable:
        margin = max(3, size // 32)
        draw.rounded_rectangle(
            (margin, margin, size - margin, size - margin),
            radius=max(2, size // 32),
            outline=(255, 246, 233, 90),
            width=max(1, size // 256),
        )
    # The closed counters of 见 should be readable even at 192 px.
    glyph_size = int(size * 0.58 if not maskable else size * 0.48)
    font = ImageFont.truetype(str(FONT), glyph_size)
    draw.text((size / 2, size / 2), "见", font=font, fill=CREAM, anchor="mm")
    return image


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    make_icon(192).save(OUT / "icon-192.png")
    make_icon(512).save(OUT / "icon-512.png")
    make_icon(512, maskable=True).save(OUT / "icon-maskable-512.png")
    make_icon(180).save(OUT / "apple-touch-icon.png")
    make_icon(32).save(ROOT / "public" / "favicon-32.png")
    make_icon(32).save(ROOT / "public" / "favicon.ico", sizes=[(32, 32), (48, 48)])
    (ROOT / "public" / "favicon.svg").write_text(
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="8" fill="#ad3a2d"/>
  <rect x="5" y="5" width="54" height="54" rx="4" fill="none" stroke="#fff6e9" stroke-opacity=".35" stroke-width="1.2"/>
  <text x="32" y="34.5" text-anchor="middle" dominant-baseline="central" font-family="'Noto Serif SC','Songti SC','STSong','SimSun',serif" font-size="38" font-weight="600" fill="#fff6e9">见</text>
</svg>
""",
        encoding="utf-8",
    )
    print("icons written to public/icons")


if __name__ == "__main__":
    main()
