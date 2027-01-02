"""Build the course deliverable DOCX for 见字.

Run from the repository root:
    python scripts/build_docs.py

The document is intentionally generated from source so that wording, versions
and screenshots can be kept in sync with the app.  It embeds the interface
screenshots in docs/assets; the DOCX itself is the deliverable.
"""

from __future__ import annotations

import sys
from pathlib import Path

from docx import Document
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "assets"
OUT = ROOT / "docs" / "见字_设计与开发文档.docx"

INK = RGBColor(0x1E, 0x1C, 0x17)
CINNABAR = RGBColor(0xAD, 0x3A, 0x2D)
MUTED = RGBColor(0x76, 0x6C, 0x5B)
MOSS = RGBColor(0x4F, 0x5F, 0x49)
GOLD = RGBColor(0x9A, 0x77, 0x3F)
WHITE = RGBColor(0xFF, 0xFD, 0xF8)

INK_HEX = "1E1C17"
CINNABAR_HEX = "AD3A2D"
SHEET_HEX = "FCF8EF"
PAPER_HEX = "F5EFE3"
ZEBRA_HEX = "FAF6EE"
LINE_HEX = "D9D0C1"

BODY_LATIN = "SimSun"
BODY_EAST = "宋体"
HEAD_LATIN = "Microsoft YaHei"
HEAD_EAST = "微软雅黑"
MONO = "Consolas"


# --------------------------------------------------------------------------
# Low-level formatting helpers
# --------------------------------------------------------------------------
def set_rpr_fonts(rpr, latin: str, east: str) -> None:
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs"):
        rfonts.set(qn(attr), latin)
    rfonts.set(qn("w:eastAsia"), east)


def format_run(
    run,
    *,
    latin: str = BODY_LATIN,
    east: str = BODY_EAST,
    size: float = 10.5,
    bold: bool = False,
    color: RGBColor = INK,
    italic: bool = False,
):
    run.font.name = latin
    set_rpr_fonts(run._element.get_or_add_rPr(), latin, east)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    return run


def style_font(style, *, latin: str, east: str, size: float, bold: bool, color: RGBColor) -> None:
    style.font.name = latin
    set_rpr_fonts(style.element.get_or_add_rPr(), latin, east)
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = color


def set_paragraph_border(paragraph, *, bottom: bool = False, left: bool = False, color: str = CINNABAR_HEX, sz: int = 8, space: int = 4) -> None:
    ppr = paragraph._p.get_or_add_pPr()
    pbdr = ppr.find(qn("w:pBdr"))
    if pbdr is None:
        pbdr = OxmlElement("w:pBdr")
        ppr.append(pbdr)
    if bottom:
        node = OxmlElement("w:bottom")
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), str(sz))
        node.set(qn("w:space"), str(space))
        node.set(qn("w:color"), color)
        pbdr.append(node)
    if left:
        node = OxmlElement("w:left")
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), str(sz))
        node.set(qn("w:space"), str(space))
        node.set(qn("w:color"), color)
        pbdr.append(node)


def shade_paragraph(paragraph, fill: str) -> None:
    ppr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    ppr.append(shd)


def shade_cell(cell, fill: str) -> None:
    tcpr = cell._tc.get_or_add_tcPr()
    shd = tcpr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcpr.append(shd)
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)


def set_cell_margins(table, top=70, bottom=70, left=110, right=110) -> None:
    tblpr = table._tbl.tblPr
    margins = OxmlElement("w:tblCellMar")
    for side, value in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        margins.append(node)
    tblpr.append(margins)


def set_table_borders(table, color: str = LINE_HEX, sz: int = 4, left_accent: str | None = None) -> None:
    tblpr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:val"), "nil" if side in ("left", "right") and left_accent is None else "single")
        if left_accent and side == "left":
            node.set(qn("w:val"), "single")
            node.set(qn("w:sz"), "18")
            node.set(qn("w:color"), left_accent)
        elif side in ("top", "insideH"):
            node.set(qn("w:sz"), str(sz))
            node.set(qn("w:color"), color)
        else:
            node.set(qn("w:sz"), str(sz))
            node.set(qn("w:color"), color)
        borders.append(node)
    tblpr.append(borders)


def set_table_width(table, width_cm: float) -> None:
    tblpr = table._tbl.tblPr
    tblw = OxmlElement("w:tblW")
    tblw.set(qn("w:w"), str(int(width_cm * 567)))
    tblw.set(qn("w:type"), "dxa")
    tblpr.append(tblw)


def keep_row_together(row) -> None:
    trpr = row._tr.get_or_add_trPr()
    node = OxmlElement("w:cantSplit")
    trpr.append(node)


def repeat_header(row) -> None:
    trpr = row._tr.get_or_add_trPr()
    node = OxmlElement("w:tblHeader")
    node.set(qn("w:val"), "true")
    trpr.append(node)


def add_field(paragraph, instruction: str, placeholder: str) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    run._r.append(begin)
    run = paragraph.add_run()
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {instruction} "
    run._r.append(instr)
    run = paragraph.add_run()
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    run._r.append(separate)
    run = paragraph.add_run(placeholder)
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.5, color=MUTED)
    run = paragraph.add_run()
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(end)


# --------------------------------------------------------------------------
# Document builder
# --------------------------------------------------------------------------
class Report:
    def __init__(self) -> None:
        self.doc = Document()
        self.figure_no = 0
        self._setup_page()
        self._setup_styles()
        self._setup_header_footer()

    # --- setup ----------------------------------------------------------
    def _setup_page(self) -> None:
        section = self.doc.sections[0]
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.25)
        section.bottom_margin = Cm(2.1)
        section.left_margin = Cm(2.3)
        section.right_margin = Cm(2.3)
        section.header_distance = Cm(1.2)
        section.footer_distance = Cm(1.15)
        section.different_first_page_header_footer = True

    def _setup_styles(self) -> None:
        styles = self.doc.styles
        normal = styles["Normal"]
        style_font(normal, latin=BODY_LATIN, east=BODY_EAST, size=10.5, bold=False, color=INK)
        normal.paragraph_format.line_spacing = 1.35
        normal.paragraph_format.space_before = Pt(0)
        normal.paragraph_format.space_after = Pt(4)

        h1 = styles["Heading 1"]
        style_font(h1, latin=HEAD_LATIN, east=HEAD_EAST, size=18, bold=True, color=INK)
        h1.paragraph_format.space_before = Pt(16)
        h1.paragraph_format.space_after = Pt(6)
        h1.paragraph_format.line_spacing = 1.25
        h1.paragraph_format.keep_with_next = True

        h2 = styles["Heading 2"]
        style_font(h2, latin=HEAD_LATIN, east=HEAD_EAST, size=12.5, bold=True, color=CINNABAR)
        h2.paragraph_format.space_before = Pt(12)
        h2.paragraph_format.space_after = Pt(4)
        h2.paragraph_format.line_spacing = 1.25
        h2.paragraph_format.keep_with_next = True

        h3 = styles["Heading 3"]
        style_font(h3, latin=HEAD_LATIN, east=HEAD_EAST, size=10.8, bold=True, color=INK)
        h3.paragraph_format.space_before = Pt(9)
        h3.paragraph_format.space_after = Pt(3)
        h3.paragraph_format.line_spacing = 1.25
        h3.paragraph_format.keep_with_next = True

        bullet = styles["List Bullet"]
        style_font(bullet, latin=BODY_LATIN, east=BODY_EAST, size=10.5, bold=False, color=INK)
        bullet.paragraph_format.line_spacing = 1.3
        bullet.paragraph_format.space_after = Pt(2.5)
        bullet.paragraph_format.left_indent = Cm(0.62)
        bullet.paragraph_format.first_line_indent = Cm(-0.32)

        caption = styles["Caption"]
        style_font(caption, latin=HEAD_LATIN, east=HEAD_EAST, size=8.4, bold=False, color=MUTED)
        caption.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        caption.paragraph_format.space_before = Pt(3)
        caption.paragraph_format.space_after = Pt(8)
        caption.paragraph_format.line_spacing = 1.25

    def _setup_header_footer(self) -> None:
        section = self.doc.sections[0]
        header = section.header
        paragraph = header.paragraphs[0]
        paragraph.text = ""
        paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        paragraph.paragraph_format.space_after = Pt(2)
        run = paragraph.add_run("见字")
        format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.5, bold=True, color=CINNABAR)
        run = paragraph.add_run("   /   网页字帖练习与字风测评系统 · 设计与开发文档")
        format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=7.6, color=MUTED)
        set_paragraph_border(paragraph, bottom=True, color=LINE_HEX, sz=4, space=4)

        footer = section.footer
        paragraph = footer.paragraphs[0]
        paragraph.text = ""
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.space_before = Pt(2)
        for text in ("第 ",):
            run = paragraph.add_run(text)
            format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.4, color=MUTED)
        add_field(paragraph, "PAGE", "2")
        run = paragraph.add_run(" 页  /  共 ")
        format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.4, color=MUTED)
        add_field(paragraph, "NUMPAGES", "18")
        run = paragraph.add_run(" 页")
        format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.4, color=MUTED)

        section.first_page_header.paragraphs[0].text = ""
        section.first_page_footer.paragraphs[0].text = ""

    # --- content primitives --------------------------------------------
    def h1(self, text: str):
        paragraph = self.doc.add_heading(text, level=1)
        set_paragraph_border(paragraph, bottom=True, color=CINNABAR_HEX, sz=6, space=5)
        return paragraph

    def h2(self, text: str):
        return self.doc.add_heading(text, level=2)

    def h3(self, text: str):
        return self.doc.add_heading(text, level=3)

    def p(self, text: str = "", *, lead: str | None = None, style: str | None = None, italic: bool = False):
        paragraph = self.doc.add_paragraph(style=style)
        if lead:
            run = paragraph.add_run(lead)
            format_run(run, bold=True)
        if text:
            run = paragraph.add_run(text)
            format_run(run, italic=italic)
        return paragraph

    def bullets(self, items: list[str | tuple[str, str]]) -> None:
        for item in items:
            paragraph = self.doc.add_paragraph(style="List Bullet")
            if isinstance(item, tuple):
                run = paragraph.add_run(item[0])
                format_run(run, bold=True)
                run = paragraph.add_run(item[1])
                format_run(run)
            else:
                run = paragraph.add_run(item)
                format_run(run)

    def steps(self, items: list[str]) -> None:
        for index, item in enumerate(items, start=1):
            paragraph = self.doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Cm(0.45)
            paragraph.paragraph_format.space_after = Pt(3)
            run = paragraph.add_run(f"{index:02d}  ")
            format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=9, bold=True, color=CINNABAR)
            # First sentence before "：" is treated as a lead-in label.
            if "：" in item:
                lead, rest = item.split("：", 1)
                run = paragraph.add_run(lead + "：")
                format_run(run, bold=True)
                run = paragraph.add_run(rest)
                format_run(run)
            else:
                run = paragraph.add_run(item)
                format_run(run)

    def callout(self, text: str, *, lead: str | None = None, fill: str = PAPER_HEX, accent: str = CINNABAR_HEX):
        table = self.doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_width(table, 16.0)
        set_cell_margins(table, top=120, bottom=120, left=190, right=160)
        set_table_borders(table, color=LINE_HEX, sz=4, left_accent=accent)
        cell = table.cell(0, 0)
        cell.width = Cm(16.0)
        table.columns[0].width = Cm(16.0)
        shade_cell(cell, fill)
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(0)
        paragraph.paragraph_format.line_spacing = 1.4
        if lead:
            run = paragraph.add_run(lead)
            format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=9.4, bold=True, color=CINNABAR)
        run = paragraph.add_run(text)
        format_run(run, size=9.6)
        keep_row_together(table.rows[0])
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)

    def code(self, text: str) -> None:
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.left_indent = Cm(0.25)
        paragraph.paragraph_format.space_before = Pt(3)
        paragraph.paragraph_format.space_after = Pt(7)
        paragraph.paragraph_format.line_spacing = 1.15
        paragraph.paragraph_format.keep_together = True
        shade_paragraph(paragraph, "F5F0E6")
        set_paragraph_border(paragraph, left=True, color=CINNABAR_HEX, sz=18, space=7)
        run = paragraph.add_run(text)
        format_run(run, latin=MONO, east=BODY_EAST, size=8.3, color=RGBColor(0x33, 0x2D, 0x23))

    def figure(self, filename: str, caption: str, *, width_cm: float = 15.2) -> None:
        path = ASSETS / filename
        paragraph = self.doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.space_before = Pt(5)
        paragraph.paragraph_format.space_after = Pt(0)
        paragraph.paragraph_format.keep_with_next = True
        run = paragraph.add_run()
        run.add_picture(str(path), width=Cm(width_cm))
        shape = self.doc.inline_shapes[-1]
        shape._inline.docPr.set("descr", caption)
        self.figure_no += 1
        cap = self.doc.add_paragraph(style="Caption")
        run = cap.add_run(f"图 {self.figure_no}　{caption}")
        format_run(run, latin=BODY_LATIN, east=BODY_EAST, size=8.4, color=MUTED)

    def table(
        self,
        headers: list[str],
        rows: list[list[str]],
        widths: list[float],
        *,
        font_size: float = 8.6,
        bold_first_col: bool = False,
        header_size: float | None = None,
        align_first: bool = False,
    ):
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_width(table, sum(widths))
        set_cell_margins(table)
        set_table_borders(table)
        header_cells = table.rows[0].cells
        repeat_header(table.rows[0])
        keep_row_together(table.rows[0])
        for index, header in enumerate(headers):
            cell = header_cells[index]
            cell.width = Cm(widths[index])
            shade_cell(cell, INK_HEX)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(0)
            paragraph.paragraph_format.line_spacing = 1.15
            if align_first and index == 0:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            run = paragraph.add_run(header)
            format_run(
                run,
                latin=HEAD_LATIN,
                east=HEAD_EAST,
                size=header_size or font_size,
                bold=True,
                color=WHITE,
            )
        for row_index, values in enumerate(rows):
            cells = table.add_row().cells
            keep_row_together(table.rows[-1])
            for index, value in enumerate(values):
                cell = cells[index]
                cell.width = Cm(widths[index])
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER if row_index == 0 else WD_ALIGN_VERTICAL.TOP
                if row_index % 2 == 1:
                    shade_cell(cell, ZEBRA_HEX)
                paragraph = cell.paragraphs[0]
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.15
                if align_first and index == 0:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                run = paragraph.add_run(str(value))
                format_run(
                    run,
                    size=font_size,
                    bold=bold_first_col and index == 0,
                    color=INK,
                )
        for index, width in enumerate(widths):
            table.columns[index].width = Cm(width)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)
        return table

    def guide_table(self, left: list[str], right: list[str]) -> None:
        table = self.doc.add_table(rows=1, cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_width(table, 16.0)
        set_cell_margins(table, top=40, bottom=40, left=110, right=110)
        set_table_borders(table)
        for index, titles in enumerate((left, right)):
            cell = table.cell(0, index)
            cell.width = Cm(8.0)
            table.columns[index].width = Cm(8.0)
            first = True
            for title in titles:
                paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
                first = False
                paragraph.paragraph_format.space_after = Pt(3)
                paragraph.paragraph_format.line_spacing = 1.3
                number, _, label = title.partition(" ")
                run = paragraph.add_run(number + "  ")
                format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=9.2, bold=True, color=CINNABAR)
                run = paragraph.add_run(label)
                format_run(run, size=9.6)
        keep_row_together(table.rows[0])
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)


def add_cover(r: Report) -> None:
    doc = r.doc
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run("课程设计作品 · 网页字帖与字风测评")
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=9.5, bold=True, color=CINNABAR)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(str(ROOT / "public" / "icons" / "icon-512.png"), width=Cm(1.8))

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run("见字")
    format_run(run, latin=BODY_LATIN, east=BODY_EAST, size=54, bold=True, color=CINNABAR)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(3)
    run = p.add_run("网页字帖练习与字风测评系统")
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=19, bold=False, color=INK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(7)
    run = p.add_run("一笔一画，照见自己")
    format_run(run, size=12, color=CINNABAR, italic=True)

    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(4.6)
    p.paragraph_format.right_indent = Cm(4.6)
    p.paragraph_format.space_after = Pt(6)
    set_paragraph_border(p, bottom=True, color=CINNABAR_HEX, sz=8, space=1)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(0)
    p.add_run().add_picture(str(ASSETS / "screenshot-practice.png"), width=Cm(15.4))

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(9)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run("设计与开发文档")
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=15, bold=True, color=INK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run("版本 v1.0　·　2026 年 12 月　·　纯前端单页 Web 应用（React / Canvas 2D / IndexedDB / PWA）")
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.6, color=MUTED)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("小组 / 作者：【提交前填写】")
    format_run(run, latin=HEAD_LATIN, east=HEAD_EAST, size=8.6, color=MUTED)

    doc.add_page_break()


def add_front_matter(r: Report) -> None:
    r.h1("摘要")
    r.p(
        "「见字」是纯前端的网页字帖与字风测评系统。练习统一为一页多格：从当前一课未排过的字里选 1 到剩余字数组成一页，逐笔书写，"
        "按结构、笔画、笔顺、居中、大小、平稳六维评分；结束本页时给出分析，本页选中的字移出剩余，再选下一批。"
        "完成十字测字后，还会把笔形与十种开源字风比对，推荐匹配度超过 50% 的范字。"
    )
    r.p(
        "项目不依赖后端与运行时网络请求，采用 React + Canvas 2D + IndexedDB + PWA；评分与比对都在 200×200 的本地栅格完成，"
        "字体、笔顺、授权文本与离线缓存全部同源自托管。"
        "作品在原设计的“选笔—书写—评分—测字—匹配—切换范字”闭环上，补充了按剩余字选页、每课进度、每字格位、数据导出/导入、完整字库页与离线能力。"
    )
    p = r.p()
    run = p.add_run("关键词：")
    format_run(run, bold=True)
    run = p.add_run("网页字帖；Canvas 2D；手写评分；字风匹配；IndexedDB；PWA；纯前端")
    format_run(run, color=MUTED)

    r.h1("内容导览")
    r.p(
        "本文档同时承担课程要求的作品设计与开发文档、部署与运行说明、AI 使用说明与团队分工模板。"
        "设计部分以“为什么这样做”为主，开发部分给出关键算法、数据结构与验收证据；详细授权清单、AI 声明和团队模板在 docs/ 中有独立 Markdown 版本。"
    )
    r.guide_table(
        [
            "1 项目概述",
            "2 功能范围",
            "3 产品与交互设计",
            "4 视觉设计",
            "5 系统架构",
            "6 数据结构与本地存储",
            "7 书写与渲染",
            "8 六维评分引擎",
            "9 字风匹配引擎",
            "10 页面实现与工程质量",
        ],
        [
            "11 测试与验收",
            "12 性能、隐私与离线",
            "13 部署与运行",
            "14 第三方资源与许可",
            "15 AI 使用说明",
            "16 团队分工与贡献",
            "17 已知限制与后续迭代",
            "18 结论",
            "附录 A 交付文件清单",
        ],
    )
    r.table(
        ["项目", "内容"],
        [
            ["作品名", "见字（网页字帖练习与字风测评系统）"],
            ["产品形态", "纯前端单页 Web 应用 / PWA；无后端、无账号、无运行时网络请求"],
            ["文档版本", "v1.0（2026 年 12 月）"],
            ["文档包含", "设计与开发说明、测试与验收、部署与运行、第三方资源清单、AI 使用说明、团队分工模板"],
        ],
        [3.2, 12.8],
        font_size=8.6,
        bold_first_col=True,
    )
    # Remove the table's trailing spacer paragraph. Section 1 then starts on
    # a fresh page via page_break_before without leaving an empty page behind.
    if r.doc.paragraphs and not r.doc.paragraphs[-1].text.strip():
        last = r.doc.paragraphs[-1]
        last._element.getparent().remove(last._element)


def sec_overview(r: Report) -> None:
    first_heading = r.h1("1. 项目概述")
    first_heading.paragraph_format.page_break_before = True
    r.h2("1.1 一句话定位")
    r.p(
        "「见字」是一个页面内直接书写的网页字帖与字风测评系统：练习以“页”为单位，每页从当前这一课未排过的字里选 1 到剩余字数，"
        "系统记录笔迹、给出规范度评分与改进建议；完成一组测字后，系统把用户的笔形与十种开源字风比对，推荐最适合继续临写的范字。"
    )
    r.h2("1.2 核心闭环")
    r.p("产品有两条互相咬合的闭环：一条是按页推进的练字闭环，一条是认识自己字风的测评闭环。")
    r.code(
        "练字：选课 → 选本页字（1–剩余）→ 开始 → 落笔 / 逐格评分 → 确定分析 → 本页字移出剩余 → 再选剩下的 → 本课完成\n"
        "测评：十字测字 → 字风比对 → 匹配度 > 50% → 选它练 → 范字切换 → 回到练字"
    )
    r.p(
        "两条闭环共享同一套笔迹数据、同一套书写画布和同一套字体资源。测评不是独立的小游戏，而是把练字过程中写下的真实笔迹"
        "用来回答一个更有指向性的问题：“我适合先练哪一种字？”"
    )
    r.h2("1.3 设计原则")
    r.bullets(
        [
            ("纯前端闭环。", "无后端、无账号、无运行时网络依赖；索引、评分、匹配与存储都在浏览器本地完成。"),
            ("只评规范，不评艺术。", "评分看结构、笔画、笔顺、居中、大小与平稳，不评价笔锋、气韵或“书法水平”。"),
            ("笔迹与渲染分离。", "原始 Stroke 只保存坐标系、点和时间；笔刷只决定外观，评分引擎只读几何与时间。"),
            ("推荐优于评判。", "用“你适合练什么字体”替代单纯的扣分；匹配度 > 50% 的字风才进入推荐，避免噪声。"),
            ("资源开源可追溯。", "十种显示字体均为 SIL OFL 1.1；笔顺数据来自 Arphic Public License；所有授权文本随站点分发。"),
            ("先正向反馈，再谈改进。", "评语用“哪里可以怎么改”的句式；连续习字与每课选页进度用于鼓励持续练习。"),
        ]
    )
    r.h2("1.4 对原始设计的主要调整")
    r.p("原始设计文档给出了完整设想。实现时根据桌面与手机的实际使用距离、信息密度和离线需求做了以下调整：")
    r.table(
        ["原始设计", "最终实现", "理由"],
        [
            ["单字页与多字页两套页面", "统一为一页多格的页练习：每课从剩余字中选 1 到剩余字数，单字页也是只选 1 个字的页", "避免维护两套布局与评分入口；选页流程也能覆盖原来“一个字一个字写”的使用方式"],
            ["单字大画布 + 整页小格", "每页显示所选字，每字沿用该字在这一课保存的位置与大小，可拖动/缩放", "保留临帖排版自由度，同时让单字、多字共享同一套格子与评分数据"],
            ["字体与笔顺数据缓存进 IndexedDB", "静态字体子集随站点发布，按需加载，笔顺 JSON 直接打包", "字体属于版本化资源，静态资源比运行时缓存更稳定，也便于离线"],
            ["P0—P3 分阶段迭代", "完成 P0、P1 与部分 P3；追加导出/导入、PWA 与响应式", "先保证评分—匹配—切换范字的主闭环，再补全留存与离线体验"],
            ["五支笔各有“默认模式”", "以提示形式展示建议模式；实际模式独立选择，初始为铅笔 + 描红", "保留“铅笔打稿、钢笔成稿”的暗示，但不强行改变用户已经选好的模式"],
            ["字库 10–20 款，覆盖更多风格", "10 款经核实的 OFL 字体，全部做子集化", "每款字体都可商用、可追溯，并能稳定覆盖 40 个练习字与 10 个测字"],
        ],
        [4.2, 5.7, 6.1],
        font_size=8.4,
    )
    r.h2("1.5 与课程要求的关系")
    r.p(
        "课程要求强调教育向网页作品、第三方资源明示、完整文档、AI 声明、部署说明与团队分工。见字把书写、评分与字风测评做成"
        "一个可反复使用的学习工具，并用“按页推进、本课剩余字”的轻量进度机制保持练习动机；所有第三方字体、笔顺数据、库与工具都在文档第 14 章"
        "和站内“版权与致谢”弹窗中明确列出。"
    )


def sec_features(r: Report) -> None:
    r.h1("2. 功能范围")
    r.h2("2.1 功能清单")
    r.table(
        ["模块", "已实现的能力", "状态"],
        [
            ["字帖与页选字", "四帖共 40 字（起笔 / 间架 / 常用 / 自然）；先选字帖，再从这一课剩余字里选 1 到剩余字数组成一页；完成后选剩下的字，直到这一课全部选完", "已实现（本轮调整）"],
            ["书写画布", "640 逻辑像素、高 DPI；鼠标/触屏/手写笔 Pointer Events；逐笔记录坐标与时间；单点笔画；撤销；重写；书写框内快速连点不触发双击缩放或文字选择；全局长按不弹出复制/翻译菜单", "已实现"],
            ["描红 / 默写", "描红显示范字；默写隐藏范字", "已实现"],
            ["五种等宽笔", "铅笔、钢笔、圆珠笔、中性笔、马克笔；切换后只影响之后的笔画；建议模式提示", "已实现"],
            ["开写 / 停笔", "页练习与测字都先点开始才能落笔；未开写时画布不接收指针事件；停笔后回到可再次开始的状态", "已实现（优化）"],
            ["字与框、笔触调节", "页练习选中本页字后，用「字与框大小」（×0.33–×2.00 相对档位）把当前页可见字格的范字与格子框整体缩放，范字始终以格宽 94% 贴合格子；拖右下角时范字随格子等比变化。测字页的对应控件改为「米字格大小」（纸宽 18%–55%），直接控制单格大小，有范字时按格宽 94% 居中随格缩放；笔触粗细仍为 60–180%，右侧黑色圆点、笔架色点与实际落笔使用同一 CSS 像素宽度公式（3–24px），圆点与框内线宽一致；笔触按笔画保存、只影响之后的新笔画", "已实现（优化）"],
            ["测字米字格自由排版", "测字纸面改为与页练习同样的单张纸，只放一个空白米字格；未开写时可拖动、拖右下角缩放或拖「米字格大小」滑块，停笔后可继续调整；位置/大小以 match:cell 保存在 jianzi.sheet.layouts.v1，切换测字字或刷新不重置；范字只在“看一眼范字”时出现，并居中随米字格缩放", "已实现（本轮）"],
            ["测字响应式适配", "iPad/触屏保持单栏纸面；≥1280 且 hover/pointer fine 的桌面把笔架与设置放在纸右侧，纸面最大 540px；≤600 手机隐藏测字说明、压缩卡片边距", "已实现（本轮）"],
            ["页练习与进度", "每页只显示本页选中的字；每字沿用这一课保存的位置与大小，未开写时可拖动、拖右下角缩放；本页结束（关闭分析）后本页选中的字全部移出剩余，继续选下一批，直到这一课走完；每课进度按 `jianzi.sheet.sessions.v1` 保存在本机", "已实现（本轮调整）"],
            ["快速排版", "未开写或停笔时，把本页已选字格按居中网格重新排列：保留当前页平均字格大小，放不下时等比缩小；未选字格与隐藏字格不动；结果写入本机排版存储", "已实现（本轮）"],
            ["整体字形预检与足迹标记", "在加权总分前综合笔画数、轮廓/笔画匹配、笔顺与墨迹总长度做整体判断；明显乱涂时仍显示并保存分数，只在分数旁标注「异常，建议重写」；字形基本完整但笔画匹配 ≥75% 且笔顺分 ≤50（明显顺序颠倒）时也标记异常并说明笔顺原因；足迹最近笔迹会重新判断旧记录", "已实现（优化）"],
            ["完成确认与最终分析", "本页点「确定」；字形完整度（18px 容差内参考笔顺骨架覆盖率 × 墨迹长度比，封顶 100；≥85% 视为写完）不足时先询问是否结束，结束后弹本字（仅 1 格时）或整页最终分析；未写格子不计入整页平均，未完整格子按 0.7 + 0.3 × 字形完整度折算；关闭分析后本页选中的字全部移出剩余", "已实现（本轮调整）"],
            ["六维评分", "结构、笔画、笔顺、居中、大小、平稳；加权总分；单字分析中显示六条分项", "已实现"],
            ["反馈 UI", "单字六维分析、整页逐格分析、最多三条可操作建议、整体字形异常提示", "已实现"],
            ["笔顺演示", "WritingBoard 仍支持按标准笔画中线逐笔动画；测字页保留“笔顺”按钮", "已实现（测字页）"],
            ["字库", "10 种开源字风；分类筛选；字风卡片；设为范字；字风详情", "已实现"],
            ["测字", "固定 10 字；覆盖五种结构；进度、字字评分与完成状态", "已实现"],
            ["字风匹配", "10 字 × 10 种字体比对；>50% 才展示；匹配度与结构均分并列；选它练", "已实现"],
            ["本地存储", "IndexedDB 自动保存；localStorage 兜底；偏好记忆；当前测字会话；每课选页进度与每字格位", "已实现"],
            ["足迹", "进步曲线、练习统计、连续习字、最近记录、笔迹缩略图", "已实现"],
            ["数据迁移", "导出 JSON、导入并校验、清空笔迹与测字记录", "已实现（加分项）"],
            ["PWA 与离线", "安装清单、Service Worker、离线刷新、字体离线可用", "已实现（加分项）"],
            ["整行排版与作品导出", "原设计的 M5 延伸；当前已有多字页与按剩余字选页", "未实现（路线）"],
            ["账号 / 云端同步 / 社交", "原设计明确排除", "明确不做"],
        ],
        [2.8, 11.4, 1.8],
        font_size=8.4,
        bold_first_col=True,
    )
    r.h2("2.2 非目标")
    r.bullets(
        [
            "毛笔与压感变宽、笔锋、提按、墨色评判：普通鼠标与触屏没有稳定压感数据，强行评估会误导用户。",
            "拍照或图片识别评分：本作品只评估页面内真实书写的笔迹，不做图像识别。",
            "专业书法评级、艺术性评分、人格分析：评分器只判断几何与笔顺的“规范”，字风匹配也只是字形相近度的参考。",
            "账号体系、社交分享、云端同步：本作品把隐私和离线作为核心体验；多设备迁移用 JSON 手动完成。",
            "整行排版、作品长图与跨设备同步：当前聚焦按页推进的规范练习；这些是后续可扩展的方向。",
        ]
    )
    r.h2("2.3 当前资源规模")
    r.bullets(
        [
            ("练习字：", "40 个，分四帖（起笔 / 间架 / 常用 / 自然）；每字都有标准笔顺中线、笔画轮廓与范字字形。"),
            ("测字集：", "10 个：永、山、水、明、林、和、思、字、国、同，覆盖独体、左右、上下、全包围、半包围。"),
            ("展示字体：", "10 款 SIL OFL 1.1 字体；界面宋体为 Noto Serif SC 的 regular / semibold 子集。"),
            ("笔顺数据：", "来自 hanzi-writer-data / Make Me a Hanzi；仅内置练习所需的 40 字。"),
        ]
    )


def sec_experience(r: Report) -> None:
    r.h1("3. 产品与交互设计")
    r.h2("3.1 信息架构")
    r.table(
        ["入口", "路由", "主要任务"],
        [
            ["主页", "#/home", "书房工作台：开始习字、四个功能入口与今日统计；网站默认入口"],
            ["页练习（原习字与整页练习）", "#/sheet", "选字帖、从本课剩余字里选本页 1–剩余字数；每字沿用本课格位，可拖动/缩放；开写后逐格书写、撤销、评分；结束后继续选剩下的字"],
            ["测字", "#/match", "完成十字测字、查看字风比对结果、选它练、重新测字"],
            ["字库", "#/fonts", "浏览十种字风、查看特征与来源、设为范字"],
            ["足迹", "#/history", "查看进步、练习记录、笔迹缩略图、导出/导入与清空"],
        ],
        [2.4, 2.7, 10.9],
        font_size=9,
        bold_first_col=True,
    )
    r.p(
        "五个页面共享一枚品牌印（见）、今日已写字数和帮助入口；品牌印回到默认主页。原单字习字页已并入页练习（旧 `#/practice` 重定向到 `#/sheet`），"
        "单字与多字不再维护两套书写界面。页面内不出现二级设置页；字帖选择、页选字、评分与设置都放在页练习的同一屏内。"
    )
    r.h2("3.2 习字流程")
    r.steps(
        [
            "选字帖：页练习顶部选择四帖之一；切换字帖会读取该课剩余字与本机该课格位，不清理其他课的选页进度。",
            "选本页字：面板只列出当前这一课尚未排过的字，至少选 1 个、最多选剩余字数；可“全选剩余”或清空。选中的字按本课顺序组成这一页。",
            "格位排版：每页只显示本页选中的字；每字沿用这一课保存的位置与大小，未开写时拖动/缩放，开写后隐藏手柄；也可点「快速排版」把本页字格按居中网格自动排好（保留平均大小，放不下时等比缩小，未选字格不动）。",
            "开写保护：点“开始书写”后才允许落笔；未开写时画布不接收指针事件，停笔后回到可再次开始的状态。",
            "选笔与模式：在“笔、范字与字框设置”中切换描红/默写与五支笔；选中本页字后可用「字与框大小」把本页可见字格与范字整体缩放，也可拖格子右下角单独调整；初始组合是铅笔 + 描红。",
            "落笔：每次按下、移动、松开都记录为一条 Stroke，移动事件合并采样，时间戳与坐标同时保存。",
            "逐格评分：每次松开后立即更新当前格总分并保存；新一笔到来时取消上一轮未完成的评分；异常时在当前格旁给出“异常，建议重写”。",
            "继续：可以撤销当前格上一笔、重写当前格；撤销按钮有图标并在有笔可撤时朱砂高亮。",
            "结束本页：点“确定”；按字形完整度（18px 容差内参考笔顺骨架覆盖率 × 墨迹长度比，≥85% 视为写完）判断是否仍有格未完整，有则先询问继续写还是结束。选择结束后给出最终分析（页内只有 1 个字时为本字六维分析，多字时为整页逐格分析）；未写格子不计入平均，未完整格子按字形完整度折算。",
            "推进剩余字：关闭分析后，本页选中的字全部移出这一课的剩余（不管是否写完整）；若还有剩余，自动回到选字面板选下一页；全部选完后显示完成状态，可“重新开始这一课”。",
        ]
    )
    r.figure(
        "screenshot-practice.png",
        "统一页练习：先选本课剩余字组成一页，再开始；单字页与多字页使用同一套纸面、格位、评分和最终分析。",
    )
    r.h2("3.3 测字流程")
    r.steps(
        [
            "从主页卡片或顶部导航进入测字；默认凭记忆书写，也可以“看一眼范字”，但界面会提醒这会把范字风格带进笔迹。",
            "测字纸面只有一张空白米字格；未开写时可拖动米字格、拖右下角缩放、拖「米字格大小」滑块（纸宽 18%–55%），键盘方向键也可微调大小；布局以 match:cell 保存在本机，切换测字字与刷新后保留。开写后锁定格子，停笔后可再调整；有范字时按格宽 94% 居中并随米字格缩放。",
            "依次完成十个字。每一个字的状态点会记录进度；换字不会丢失已经评分的尝试。",
            "十字完成后，主按钮变为“与十种字风比对”；比对过程中画布与切换按钮禁用，避免中途改变样本。",
            "结果页先给出最接近的字风与匹配度，再列出其他 > 50% 的字风；与本轮结构均分并列展示。",
            "点击任一“选它练”把该字风设为范字并回到页练习；点击“重新测字”开启新的会话，旧结果仍留在足迹里。",
        ]
    )
    r.h2("3.4 反馈呈现原则")
    r.bullets(
        [
            ("总分醒目但不孤单。", "分数环、等级与一句评语放在一起；等级描述用“落笔有度 / 渐入佳境”等正向语汇。"),
            ("分项可视化。", "六条细条显示真实权重与得分；结构色为朱砂，笔画为墨，其余为苔绿与赭金，强调层次而不是制造噪声。"),
            ("提示必须可操作。", "最多三条建议，分别指向结构、笔画数、笔顺、重心、大小或抖动/回描；不写“写得差”。"),
            ("结论必须可执行。", "单字分析给六维分与最多三条建议；整页分析给逐格字形完整度与最终分，方便决定下一批选哪些字。"),
            ("诚实地区分风格与质量。", "匹配度只代表笔形相近；结果页同时给出结构均分，并写明“像某种字体不等于写得规范”。"),
        ]
    )
    r.h2("3.5 响应式与可访问性")
    r.p(
        "统一页练习在桌面、平板和手机上使用同一套纵向结构：标题与字帖选择、本页选字或纸面、工具栏（当前格/进度/开始/确定）、可折叠的笔、范字与字框设置。"
        "选字面板在窄屏使用 5 列字卡，纸面与字格按屏宽收缩；1440×900、1366×768、820×1180、390×844 均保持一屏且无横向溢出。"
        "测字页的响应式以“不动 iPad”为前提：820×1180 触屏仍为单栏纸面 544×755、格 271px，改造前后截图逐像素一致；"
        "≥1280 且主指针为鼠标/触控板的桌面把笔架与设置移到纸右侧（220px 工具列），1440 下纸面 520×722、格 259px，1920 下纸面 540、格 269px，不产生横向溢出；"
        "≤600 手机隐藏测字面板说明并压缩卡片边距，390 下纸面 340×472、格 169px。"
    )
    r.figure(
        "screenshot-mobile.png",
        "手机宽度 390 px 的首屏：标题、字帖选择与“这一页写哪几个字？”选页面板；单字选 1 个、多字选多个，至少选 1 个。",
        width_cm=7.1,
    )
    r.bullets(
        [
            "所有可点击控件都是原生 button / a，带 aria-label、aria-pressed、aria-checked 或 role=switch；弹窗带焦点陷阱、Esc 关闭与关闭后焦点恢复。",
            "有 :focus-visible 样式、跳转主要内容链接、prefers-reduced-motion 降级；动效只用于表达状态和层级，不依赖动效才能完成任务。",
            "正文和关键标签的对比度经过调整；小字号仅用于装饰性英文标签和辅助信息，核心信息不会只靠颜色传达。",
            "画布本身依赖指针输入，无法用纯键盘书写；其余流程（选字、切笔、查看评分、测字列表、导出、切换范字）均可键盘操作。",
        ]
    )
    r.h2("3.6 教育性与轻量进度")
    r.p(
        "统一页练习把“这一课还剩多少字”做成显式的进度：每页最少选 1 个、最多选剩余字数，本页结束后自动回到选字，直到这一课全部选完，"
        "也可以随时用“重新开始这一课”清空本课选页进度。连续习字天数与足迹统计提供轻量的回访动机。"
    )
    r.p(
        "这套机制刻意保持克制：没有排行榜、没有抽奖、没有强制打卡；它把“今天写了哪些字、这一课还剩哪些字”变得可见，"
        "同时不因为某页没写完整而阻止用户继续。"
    )
    r.h2("3.7 教学设计：怎么教人练字")
    r.p(
        "「见字」不是书法艺术课，而是“以练代教、以评促改”的规范字练习环境：先让学习者看见范字，再描红、默写，"
        "通过即时反馈知道哪里要改，改完再推进。网站不强制固定顺序，但默认路径是："
        "选帖定向 → 读帖 → 描红 → 默写 → 即时反馈 → 订正 → 完成推进。"
    )
    r.steps(
        [
            "选帖定标与选页：从四帖之一的本课剩余字里选 1–剩余字数，组成本页；一页一个字也可以。",
            "读帖：描红模式下范字显示在田字格内；可切换范字字体、调整字与框/米字格大小；测字页另有「看一眼范字」与「笔顺」动画。",
            "描红：默认铅笔 + 描红，在范字上建立字形与位置经验；范字位于墨迹下方。",
            "默写：隐藏范字，凭记忆重写，从有支架的模仿转向独立提取。",
            "即时反馈：每松开一笔更新结构、笔画、笔顺、居中、大小、平稳六维分，最多三条可执行建议；明显乱涂或笔顺明显颠倒时标异常，不拦截评分。",
            "订正：撤销上一笔或重写当前格，再观察分数变化；把错误变成下一笔动作。",
            "完成与推进：按「确定」后先判断字形完整度，再给本字或整页分析；关闭分析后本页字移出本课剩余，继续下一页。",
        ]
    )
    r.bullets(
        [
            ("支架与撤除。", "描红→默写：先有范字辅助，再撤去辅助。"),
            ("形成性评价。", "反馈发生在每一笔之后，而不是一页写完才评分。"),
            ("掌握学习与错误纠正。", "字形完整度 ≥85% 才算写完；未完整会提示并折算；异常、笔顺提示和重写让错误可改。"),
            ("低门槛与积累。", "一页可选 1 个字；无排行榜和强制打卡；每课剩余字、连续习字与足迹形成轻量进度。"),
            ("迁移与边界。", "字风测字和可选范字用于兴趣与风格观察，不替代规范评价；当前是练习反馈系统，不是完整课程，标准笔顺动画主要在测字页，页练习以范字、描红/默写和评分反馈为主。"),
        ]
    )
    r.p("完整版见 docs/教学设计.md。")


def sec_visual(r: Report) -> None:
    r.h1("4. 视觉设计")
    r.h2("4.1 设计概念")
    r.p(
        "视觉方向来自“纸、墨、朱、印”四个字：米色纸张、近墨色文字、朱砂用于关键动作和印章、细线与留白构成类似册页的秩序。"
        "它不采用通用后台的白底卡片风格，也不把中国风简化成红金渐变的装饰，而是让“字帖”本身成为界面：田字格、竖排小字、"
        "选字卡、纸面、工具栏与最终分析共同构成一个安静、可读、可停留的书写空间。"
    )
    r.p(
        "品牌识别是一枚朱砂色方印：内嵌细边与宋体“见”字，既出现在左上角，也被用作 PWA 图标、加载页和封面图形。"
        "每个页面都有自己的叙事性标题（如“墨迹会留下，进步也是”），但功能标题始终直接说明当前任务。"
    )
    r.h2("4.2 配色与设计令牌")
    r.table(
        ["令牌", "色值 / 用途"],
        [
            ["--paper / --sheet", "#F3EEE2 页面纸色 / #FCF8EF 卡片纸色；承载温暖、低对比的纸面"],
            ["--ink / --ink-soft", "#1E1C17 主墨色 / #5F594D 正文辅助色；不使用纯黑，避免屏幕上的生硬"],
            ["--ink-faint", "#766C5B 帮助、时间、说明；较浅但并不失去可读性"],
            ["--cinnabar", "#AD3A2D 朱砂；用于品牌印、当前态、总分、主按钮与关键提醒"],
            ["--moss / --gold", "#4F5F49 苔绿 / #B18D52 赭金；用于次要强度、平稳与提示性信息"],
            ["--line / --line-strong", "rgba(40,33,21,.13) / .26；细线分隔与输入边界"],
        ],
        [3.6, 12.4],
        font_size=8.7,
        bold_first_col=True,
    )
    r.p(
        "颜色不是唯一的信息编码：激活态同时有背景、字重、位置或边框变化；评分的每一维都有文字标签和数值，"
        "页选字的选中态同时用边框、对勾与“本页已选 N 字”表达。"
    )
    r.h2("4.3 字体与文本层级")
    r.bullets(
        [
            ("界面宋体：", "Noto Serif SC regular / semibold 子集；标题、正文、按钮都使用它，让中文的阅读气质统一。"),
            ("展示黑体/标题：", "小型说明、英文眉题和辅助标签使用系统无衬线字体，形成清晰的字号与字重层级。"),
            ("字风样张：", "每款字体只用于展示该字体的“永”与“见字如面”，避免在界面正文中滥用不同字形造成噪声。"),
            ("颜色即层级：", "墨色负责内容，朱砂负责行动与强调，淡墨负责解释；同一种颜色不承担相互矛盾的角色。"),
        ]
    )
    r.h2("4.4 界面组件")
    r.p(
        "组件围绕“可书写的桌面”设计：页练习把本课剩余字做成册页式选字卡，选中的字进入纸面成为田字格；"
        "字库页把每款字体做成一张可翻阅的样张卡，卡片内的淡红色田字辅助线仍然呼应书写。"
    )
    r.bullets(
        [
            "按钮与菜单：墨色胶囊、圆角细边与短横线 hover；字体菜单带字形缩略与当前对勾，不使用浏览器原生 select 的粗暴样式。",
            "笔架：五支笔用五个不同直径、不同墨色的圆点与名称表示；圆点直径与当前粗细下实际落笔的 CSS 线宽相同；选中的笔有浅墨背景和细边，提示文字给出建议模式。",
            "笔触预览：笔触粗细滑块右侧是一枚黑色圆点，直径随笔种基准宽度与 60–180% 粗细倍率变化（3–24 px），与框内实际落笔线宽一致，让“当前笔触有多粗”一眼可见。",
            "评分环：朱砂进度环配刻度点；不评分时显示“— / 尚未落笔”，避免把 0 分误读为失败。",
            "页选字卡：本课剩余字以字形 + 结构/笔画小字呈现；选中后右上角出现朱砂对勾，底部显示“本页已选 N 字”。",
            "每字格位：纸面里每个字沿用本课保存的位置与大小，未开写时显示右下角缩放角标；开始后只接收落笔。",
            "版权弹窗：字体以“字形 + 名称 + 分类 + 英文名 + 许可”的形式列出，附本地授权文本与来源链接，强调“资源可追溯”。",
        ]
    )
    r.h2("4.5 动效、纸感与降级")
    r.p(
        "纸面纹理用内联 SVG 噪声滤镜生成，不加载图片；田字格边框、虚线和角标由 Canvas 2D 绘制，线条颜色与透明度经过多轮"
        "对比度调整。页面进入、卡片 hover、按钮按压和印章只使用 150—550 ms 的短动效；当系统设置为减少动态效果时，"
        "CSS 动画和过渡被压缩为几乎瞬时，核心功能不受影响。"
    )
    r.figure(
        "screenshot-fonts.png",
        "字库页：左侧为标题、说明与统计，右侧是当前范字的深色样张卡；下方为可筛选的字风样张卡。",
    )
    r.p(
        "所有图标为内联 SVG 手写路径，所有配图都由页面自身渲染（截图只用于文档说明）；没有使用第三方插画、图库或模板。"
    )


def sec_architecture(r: Report) -> None:
    r.h1("5. 系统架构")
    r.h2("5.1 分层结构")
    r.table(
        ["层", "主要文件 / 技术", "职责"],
        [
            ["页面与组件层", "src/pages、src/components、src/styles；React + 原生 CSS + Canvas", "呈现主页、页练习、测字、字库、足迹五个页面，以及选页面板、弹窗与组件；把用户操作转为状态变化"],
            ["应用状态层", "src/context/JianziContext.tsx；React Context", "加载/持久化偏好与记录；串行写入队列；为页面提供 upsert/remove/import 等操作"],
            ["领域算法层", "src/lib/scoring/*；纯 TypeScript", "归一化、IoU、距离场、笔画匹配、LCS、平稳度与 F1 匹配；不依赖 React"],
            ["数据与资源层", "src/lib/storage.ts、src/data、src/assets/fonts、public/licenses", "IndexedDB/localStorage；笔顺 JSON；本地 OFL 字体子集与授权文本"],
        ],
        [2.6, 6.4, 7.0],
        font_size=8.6,
        bold_first_col=True,
    )
    r.h2("5.2 一次书写的调用链")
    r.steps(
        [
            "WritingBoard 捕获 pointerdown，创建包含起点、时间与笔种的 Stroke；pointermove 追加点；pointerup 结束这一笔并交给页面。",
            "页面把新笔画加入本地笔画列表，创建/更新当前 Attempt；调用 computeScore(char, fontId, strokes)。",
            "评分器等待本地字体就绪，生成参照字形与用户笔迹两张 200×200 的二值遮罩，完成结构 IoU 与面积/重心指标。",
            "评分器读取该字的标准笔顺中线，与用户笔画做一对一几何匹配，计算完整度与笔序 LCS，并汇总平稳度。",
            "评分器返回六维分数、总分、等级与最多三条建议；页面更新当前格分数，并通过 Context 将 Attempt 写入 IndexedDB。",
            "用户切到测字并完成十字后，匹配引擎对每一字 × 每一字体生成参照遮罩与用户遮罩，计算容差 F1，过滤并排序。",
        ]
    )
    r.h2("5.3 技术选型")
    r.table(
        ["类别", "选型", "理由"],
        [
            ["渲染", "原生 Canvas 2D + Pointer Events", "足以处理单字书写、DPI 缩放与动画；不引入图形库，控制包体与可控性"],
            ["界面", "React 19 + TypeScript + 原生 CSS", "组件的状态与副作用清晰；CSS 设计系统完全可控，无 UI 库默认样式"],
            ["图像算法", "自研：距离场、Chamfer 匹配、LCS、PCA / 抖动 / 回描", "轻量、可解释、离线可用；无需 OpenCV.js 或云端模型"],
            ["存储", "IndexedDB，localStorage 兜底", "可保存结构化 Stroke；大容量；无账号与网络"],
            ["字体数据", "静态 WOFF2 子集 + 本地授权文本", "避免运行时网络；降低包体；许可证透明"],
            ["离线", "vite-plugin-pwa / Workbox", "生成清单与 Service Worker，一次集成即可缓存全部静态资源"],
            ["测试", "Vitest + TypeScript 严格模式 + ESLint", "算法是纯逻辑，适合单测；静态检查保证接口一致性"],
        ],
        [2.2, 6.0, 7.8],
        font_size=8.6,
        bold_first_col=True,
    )
    r.h2("5.4 关键设计决策")
    r.bullets(
        [
            ("笔迹与渲染彻底解耦。", "每个 Stroke 记录 brush 与 points；渲染器只读取笔种配置；评分器完全不看颜色、粗细或透明度。"),
            ("纯客户端算法。", "评分与匹配都没有网络调用；同一组笔迹、范字和字体在任何地方都得到相同结果（浏览器 Canvas 抗锯齿可能有极微小差异）。"),
            ("页面状态与持久化分层。", "页面保留当前会话的分数、撤销令牌；Context 负责去重 upsert 与串行写入，避免快速落笔造成乱序覆盖。"),
            ("字体先加载再绘制。", "ensureFontLoaded 带缓存、超时与失败兜底；范字与参照遮罩共用同一加载结果，避免回退字体悄悄改变评分。"),
            ("任何时刻可离线。", "除 Service Worker 外，运行时代码不请求外部资源；导出/导入用浏览器原生 Blob 与 File API。"),
        ]
    )
    r.h2("5.5 目录与模块约定")
    r.p(
        "src/lib 下按职责拆分为 brushes、characters、fonts、format、hanzi、ink、storage、board、fontLoader 及 scoring/ 子目录；"
        "页面不直接操作 IndexedDB，而是调用 useJianzi；评分/匹配函数尽量接受纯数据并返回纯对象，方便单测。"
        "所有类型集中在 src/lib/types.ts，页面之间不重复定义数据形状。"
    )


def sec_data(r: Report) -> None:
    r.h1("6. 数据结构与本地存储")
    r.h2("6.1 核心数据模型")
    r.table(
        ["模型", "关键字段", "说明"],
        [
            ["Point", "x, y, t", "画布逻辑坐标（640×640）与毫秒时间戳；用于抖动/回描判断，不参与绝对位置评分之外的任何用途"],
            ["Stroke", "id, points[], brush, width?, widthCss?, startTime, endTime", "一笔；记录笔种、640 逻辑宽与屏幕 CSS 像素宽（widthCss，新记录）及时间跨度；每笔保留自己的笔种和粗细，切换笔种/笔触不会重绘旧笔"],
            ["Attempt", "id, char, fontId, mode, strokes[], score, lessonId, source, sessionId?, createdAt, updatedAt", "原设计中的 PracticeItem；一次单字尝试，既可能来自习字（source=practice）也可能来自测字（source=match）"],
            ["ScoreResult", "total + 六维分数 + shapeCompleteness + tips[] + level + verdict（+ 可选 needsRewrite / rewriteReason）", "评分结果快照；shapeCompleteness 为 18px 容差参考骨架覆盖率 × 墨迹长度比（0–100）；保存后无需重新渲染即可在足迹中回看；旧记录在足迹中用当前规则重新检查"],
            ["FontMeta", "id, name, family, category, traits[], description, license, sourceUrl", "十款字风的元信息与授权来源"],
            ["MatchReport", "id, sessionId, testChars[], avgStructure, matches[], topFontId", "一次完整的字风比对；保留所有字体分数，展示时再按阈值过滤"],
            ["Preferences", "fontId, brush, mode, lessonId, char, matchSessionId, guideSize, brushThickness, hintSeen", "用户偏好与当前测字会话；笔触粗细与字体/笔种在此持久化。guideSize 为旧版 2–12 cm 范字大小控制留下的兼容字段，当前测字页不再使用；测字格大小存于 SheetLayout 的 match:cell，范字随格缩放。页练习的「字与框大小」是当前页的相对缩放"],
            ["SheetLayout", "（localStorage）lesson:<id> → SheetPosition[]（含 x、y、size）；match:cell → [SheetPosition]", "页练习每课 10 个字各自的格位中心与边长；测字页单格使用 match:cell 保存一个位置；两者都只保存在本机，不进入 Attempt 导出格式，刷新后仍保留；旧版缺 size 的位置读取时补默认 27%"],
            ["SheetSession", "（localStorage）jianzi.sheet.sessions.v1 → lessonId: string[]", "每一课已经排过并结束页面的字；剩余字 = 本课字 - 已排字。只保存在本机，不进入 JSON 导出；当前页未结束的选字不写入"],
        ],
        [2.4, 6.6, 7.0],
        font_size=8.3,
        bold_first_col=True,
    )
    r.p(
        "Point 与 Stroke 的坐标使用画布内部的 640×640 逻辑坐标（不是 CSS 像素）；画布会按设备像素比设置后备存储，在 Retina 或高分屏上保持清晰。"
        "保存原文坐标而不只保存归一化坐标，是为了让足迹缩略图能够还原真实位置。"
    )
    r.h2("6.2 IndexedDB 结构")
    r.table(
        ["对象仓库", "主键", "索引 / 内容", "用途"],
        [
            ["attempts", "id", "byCreatedAt、byChar；Attempt", "全部习字与测字尝试；按时间排序后供足迹与测字进度使用"],
            ["prefs", "key", "固定 key='prefs'；Preferences", "当前范字、笔种、模式、字帖/字、测字会话与提示状态"],
            ["reports", "id", "byCreatedAt；MatchReport", "每次完整测字报告；一个会话取最近一份展示"],
        ],
        [2.5, 2.0, 5.0, 6.5],
        font_size=8.6,
        bold_first_col=True,
    )
    r.p(
        "数据库名 jianzi-db，版本 1。若 IndexedDB 在隐私模式或受限环境中无法打开，存储层会无缝改用 localStorage（键名带 jianzi. 前缀），"
        "内存中同时保留一份拷贝。正常浏览器下不会出现“不能保存”的空白状态。"
    )
    r.h2("6.3 数据生命周期")
    r.bullets(
        [
            ("自动保存：", "每写完一笔、评分完成后立即 upsert 当前 Attempt；后续笔画更新同一条记录，不会为同一张习作生成大量记录。"),
            ("撤销：", "移除最后一笔并重新评分同一条 Attempt；如果撤到没有笔画，删除当前未完成记录；旧的重写版本不受影响。"),
            ("重写：", "保留当前已评分记录，清空画布并开始新的 Attempt；因此足迹中会留下同一字不同版本的对比。"),
            ("清空：", "足迹页的“清空笔迹与测字记录”同时清除 attempts 与 reports，保留字体与笔种偏好；不可撤销，需二次确认。"),
            ("导出：", "包含 app='jianzi'、version=1、exportedAt、attempts、reports、prefs 的 JSON；通过浏览器 Blob 下载。"),
            ("导入：", "校验 app 标记、数组结构与偏好字段，文件限制 8 MB；整库替换后重新计算当前测字进度。未知字段会被忽略。"),
        ]
    )
    r.code(
        '{\n  "app": "jianzi", "version": 1, "exportedAt": "2026-12-23T…",\n'
        '  "attempts": [{ "id": "…", "char": "国", "score": { "total": 82, "…": "…" }, "strokes": [ … ] }],\n'
        '  "reports": [{ "id": "…", "sessionId": "match-…", "avgStructure": 55, "matches": [ … ] }],\n'
        '  "prefs": { "fontId": "lxgw-wenkai", "brush": "pen", "mode": "trace", "char": "国", "…": "…" }\n}'
    )
    r.h2("6.4 隐私与可迁移性")
    r.p(
        "页面没有账号、cookie、埋点、分析脚本、上传接口或远程数据请求。浏览器开发者工具中除加载本站静态文件与 Service Worker 外，"
        "不会出现第三方请求；唯一的“外部访问”是用户主动点击版权弹窗中的字体来源链接。"
    )
    r.p(
        "数据可迁移性被设计为一等能力：足迹页的导出文件是可读的 JSON，换设备时导入即可恢复笔迹、测字报告与偏好。"
        "每课的选页进度（SheetSession）与每字格位（SheetLayout）只保存在本机，不进入导出；换设备后需要重新选页和排版。"
        "没有云同步并非功能缺口，而是对“纯前端、数据只属于用户”的主动取舍。"
    )


def sec_rendering(r: Report) -> None:
    r.h1("7. 书写与渲染")
    r.h2("7.1 几何、DPI 与坐标系")
    r.p(
        "画布内部固定 640×640 逻辑坐标：外圈 32 px 是纸边，田字格从 (32,32) 到 (608,608)，边长 576；十字与对角虚线把格子分成八个区域。"
        "测字页的空白米字格与页练习共用纸面、百分比中心与右下角手柄机制，一次只有一格，位置/大小存于 match:cell；未开写时可用「米字格大小」滑块（纸宽 18%–55%）或手柄调整，开写后锁定。测字页的范字（点“看一眼范字”时显示）直接按格宽 94% 居中绘制（`guideFitToCell`），随米字格缩放，不再单独按厘米设置。页练习的每个小格也以格宽 94% 绘制范字（`guideFitToCell`），从而在拖动右下角或调整「字与框大小」时，范字、田字格与格子框保持同一缩放比例。"
        "绘制在 CSS 像素中按 96 DPI 换算，评分参考不随显示大小改变；页练习中的小格会再按格宽封顶，保证范字不越出田字格。"
    )
    r.p(
        "组件把 canvas 的后备存储设为 640×设备像素比（上限 3），CSS 宽由布局决定，因此在高分屏上墨线与字帖边缘都保持清晰。"
        "指针坐标总是从 CSS 像素还原回 640 逻辑坐标；若指针拖出格子，会被夹到边界并继续记录，保证在平板边缘写字不会中断。"
    )
    r.h2("7.2 指针管线")
    r.steps(
        [
            "pointerdown：只接受主按键/主触点，检查是否落在格子内（允许 4 px 容差），启动一笔、捕获指针并记录起点。",
            "pointermove：优先读取 getCoalescedEvents() 的合并采样，每个点都带时间戳；与上一点距离小于 0.6 逻辑像素且间隔极短时跳过，减少冗余。",
            "绘制节奏：pointermove 只更新 ref 并申请一个 requestAnimationFrame；不在每次原始事件里触发 React 重渲染。",
            "pointerup：补上终点，生成结束的 Stroke，交给页面；页面自动评分并保存。pointercancel 会结束这笔而不补终点，避免触摸被系统打断时留下异常长线。",
            "触摸：canvas 设置 touch-action:none 与 user-select:none，阻止页面跟着手势滚动；未使用压力感应，保证鼠标与触屏在评分时一致。",
            "长按与选区：全页 `user-select:none`、`-webkit-touch-callout:none`；脚本拦截非编辑控件的 `contextmenu` 与 `selectstart`，触摸/手写笔按住 450ms 后清空自发选区（移动超过 12px 或抬手即取消）。手掌搭在工具栏标签、笔顺按钮或纸面上不会出现复制/翻译/搜索菜单；输入控件保留可编辑、可选取，双指缩放、单指书写与按钮点击不受影响。",
            "移动端防误退：触摸落笔时在历史栈压入一条同 URL 的临时记录，抬手 400 ms 后移除；系统或微信的返回手势若在落笔期间触发，只弹掉这条临时记录，页面不会退出。画布左右各留 8 px 安全边，避开手势热区；鼠标不启用该保护，普通浏览器返回仍可用。",
        ]
    )
    r.h2("7.3 渲染层次")
    r.p("每一帧自上而下依次绘制：")
    r.bullets(
        [
            "纸张基底层：米色渐变、径向高光、固定的伪随机纸纤维点与细短线（缓存为一张 640×640 离屏画布）。",
            "田字格：朱砂色外框、十字与对角虚线、四角小角标；线宽与透明度专门为屏幕阅读调过。",
            "范字层：选用当前字体的本地子集，字体加载完成后再绘制；描红时放在墨线下方。",
            "用户墨线层：在田字格的裁剪区域内，按每笔自己的笔种绘制圆头圆角路径；使用二次中点平滑，避免鼠标采样产生的折角。",
            "当前笔与动画层：正在写的笔画以当前笔种即时显示；笔顺演示按标准笔画中线逐笔描出，不会写入用户 Stroke。",
        ]
    )
    r.h2("7.4 五支笔的配置")
    r.table(
        ["笔种", "线宽", "颜色 / 透明度", "建议模式", "范字底图"],
        [
            ["铅笔 pencil", "2.8", "#55534D / 0.7", "描红", "加深（范字参考透明度略高）"],
            ["钢笔 pen", "4.0", "#1A1A1A / 1.0", "默写", "正常"],
            ["圆珠笔 ballpoint", "3.2", "#1C3FAA / 1.0", "默写", "正常"],
            ["中性笔 gel", "4.0", "#000000 / 1.0", "默写", "正常"],
            ["马克笔 marker", "8.0", "#222222 / 0.9", "默写", "调淡（范字参考透明度更低）"],
        ],
        [3.6, 1.7, 4.2, 2.2, 4.3],
        font_size=8.8,
        bold_first_col=True,
    )
    r.p(
        "原始设计表的线宽为 2、3、2.5、3、6 px；实现把画布扩大到 640 逻辑像素后，按同样比例略微加粗，以便在 555—620 px 的显示尺寸下仍有清楚但不过粗的墨线。"
        "五支笔都是等宽，不读取压力或速度；切换笔种不会重绘或改变已写笔画。另有 60–180% 的笔触粗细滑块：黑点、笔架色点与新笔画的屏幕线宽统一由 `resolveBrushCssWidth(baseWidth, thickness)` 计算（3–24 CSS px），新笔画同时保存 640 逻辑宽 `width` 与屏幕宽 `widthCss`；已有笔画保持自己的宽度，不随之后调节重绘。评分仍只读取坐标几何，不读取线宽。"
    )
    r.callout(
        "笔迹与渲染分离的收益：评分引擎只处理坐标、时间与标准笔顺，不关心当前选了什么颜色；因此切换笔种、随机播放笔顺动画、保存后在足迹中缩略重绘，都无需修改评分逻辑。"
        "原始设计中的核心约束在这里被落成了一条可检查的架构边界。",
        lead="关键设计 · ",
    )
    r.h2("7.5 笔顺演示")
    r.p(
        "练习字的标准笔画中线来自 hanzi-writer-data，按 1024 单位 em、y 轴的字体坐标转换到 576 的田字格：x 方向以 512 为中心，y 使用 450−y 再翻转。"
        "动画每笔从起点沿中线逐步“生长”，每笔约 260 ms、间隔 80 ms，最后停留约 620 ms 后清除。"
    )
    r.p(
        "需要注意：范字本身可能来自更风格化的字体（例如行草或毛笔楷），而笔顺动画使用的是标准笔顺中线，二者在个别字上会有位置与形状的细微差异。"
        "这一取舍保证了笔顺演示对所有字体一致，也在文档第 8 章说明为评分误差来源之一。"
    )
    r.h2("7.6 边界情况")
    r.bullets(
        [
            "单击不拖动：生成一个圆点笔画，也会触发评分；不会因为“点了一下”而崩溃或丢失记录。",
            "指针捕获：鼠标/手指拖出画布后仍然收到 move/up；结束时释放捕获。浏览器不支持捕获时自动降级。",
            "切换字/字体/模式：字切换会开启新的 Attempt；字体内切换会保留笔迹并重新评分；模式切换只改变参考与显示，不改已有笔迹。",
            "动画期间的点击：落笔会先停止动画再开始书写；此时不会把动画线条误认成用户笔迹。",
            "无障碍降级：画布本身为 role=img 并提供描述性的 aria-label；评分与页面控件仍可被辅助技术读取。",
        ]
    )


def sec_scoring(r: Report) -> None:
    r.h1("8. 六维评分引擎")
    r.h2("8.1 评分流水线")
    r.steps(
        [
            "准备：确认本地范字字体已加载；把当前范字渲染到 512×512 临时画布，裁剪墨迹包围盒后归一化到 200×200、内边距 10 px（有效 180 px）。",
            "归一化用户笔迹：按所有笔画的整体包围盒平移、等比缩放，再以 5.2 px 等宽墨线画到 200×200 遮罩；大小与位置在这里被有意消除，交给后面的独立维度。",
            "结构：对两张遮罩做容差膨胀后的 IoU；容差半径 6 px（约 3% 的字面），容忍鼠标与线条粗细的细小差异。",
            "笔画：把用户笔迹与标准笔顺中线都按整字包围盒再次归一化；用有向 Chamfer 距离计算每一对笔画的距离，按由小到大贪心完成一对一匹配。",
            "笔顺：将匹配上的用户笔画按书写顺序映射为标准笔画序号，与标准顺序求最长公共子序列；同时检测逆序对用于生成“第 N 笔顺序”的提示。",
            "位置与大小：用保留绝对位置的重心与包围盒计算居中、大小；用保留原坐标的笔画段与时间计算倾斜、抖动与回描。",
            "汇总：按 35/25/15/10/10/5 加权，四舍五入为整数；根据关键阈值选择最多三条建议和等级文案。",
        ]
    )
    r.h2("8.2 权重与算法")
    r.table(
        ["维度", "权重", "实现要点"],
        [
            ["结构", "35%", "容差 IoU = dilated 交集 / dilated 并集；由 3–4 Chamfer 距离场实现，无需形态学缓冲"],
            ["笔画", "25%", "一对一几何匹配；完整度 = 2M/(R+U)，R 为标准笔数、U 为用户笔数、M 为匹配数；阈值 0.14（归一化字面单位）"],
            ["笔顺", "15%", "同序号 LCS / R；逆序对只用于提示，不重复惩罚已由完整度覆盖的缺笔"],
            ["居中", "10%", "200×200 原始坐标遮罩求像素重心；偏离中心距离 d（以格宽为单位）按 100·exp(−(d/0.27)²) 计"],
            ["大小", "10%", "点集包围盒最长边 / 格宽；75%–90% 满分，区间外每 1% 偏差扣 3.2 分，截断到 0–100"],
            ["平稳", "5%", "横画倾角加权均值（无可用横画且字身偏长时用 PCA 主轴）；抖动路径比；笔画重叠回描检测"],
        ],
        [1.6, 1.5, 12.9],
        font_size=8.4,
        bold_first_col=True,
    )
    r.h2("8.3 关键算法说明")
    r.h3("归一化与容差")
    r.p(
        "归一化不是直接把所有笔画“铺满格子”，而是以所有笔迹的整体包围盒为基准：长边缩放到 1，短边等比，中心放到 0.5。"
        "这样，写得偏左/偏小/偏大不会把结构分拉低，位置与大小由独立维度负责。两张遮罩在同一 200×200 空间比较，"
        "使用 3–4 权重的前后两遍距离变换得到近似像素距离；容差 IoU 只在两个距离场都准备好后扫描一次，因此单次评分只需毫秒级时间。"
    )
    r.h3("笔画匹配与完整度")
    r.p(
        "对参照中线 R 与用户笔画 U 的每一对，计算双向平均点到折线距离（Chamfer），排序后贪心选距离不超过 0.14 且双方未使用的配对。"
        "完整度采用 P/R 的调和 F1：2M/(R+U)。它同时惩罚缺笔与多笔/断笔：少写一笔时不会因为“用户笔数少所以分母小”而被高估。"
        "该指标是启发式的——一条又长又准的笔画算一笔，不判断笔势与起收。"
    )
    r.h3("写完判定与字形完整度")
    r.p(
        "“写完没写完”不再用笔数判断：`computeScore` 额外计算 `shapeCompleteness`（0–100）。"
        "范字标准笔顺中线与用户笔迹都各自归一化到 200×200；参考骨架画成 5.2px 线宽。"
        "先在 18px 的宽容差内求用户遮罩对参考骨架的覆盖率（容纳个人写法差异），"
        "再乘用户与范字的归一化墨迹长度比并封顶 100。达到 85% 视为字形写完；"
        "未写完整时最终分按 0.7 + 0.3 × 字形完整度折算。该值不进入六维加权总分，也不读取用户笔画数量。"
        "墨迹长度比用于补足宽容差带来的漏判：例如缺底横的“山”覆盖仍高，但完整度为 80%，不会通过；"
        "完整的“一/三/十/人/山”分别得到 99/100/97/96/100。旧版只有 6px 容差和 80% 阈值，"
        "曾把完整写出的“三/十/人/山”误判为 56/76/22/67，这是本轮修正的直接原因。"
    )
    r.h3("笔顺")
    r.p(
        "顺序分数使用 LCS，而非严格相等：用户如果漏掉一笔但其余顺序正确，LCS 只损失缺失的笔画，不会把后面全部判错。"
        "对于“先写第三笔再写第二笔”的真实逆序，程序会在匹配对的序列中找到第一个逆序对，并把较早的那一笔的用户序号 +1 写进提示（第 N 笔）。"
        "若没有逆序、只是缺笔，不会生成“顺序不对”的误导提示，缺笔由完整度建议负责。"
    )
    r.h3("重心、大小与平稳")
    r.bullets(
        [
            ("居中：", "原始坐标遮罩的重心相对格心的偏移；若偏右上，提示向左下挪一点。指数衰减使 0.1 格偏移仍约 87 分，避免正常的手写重心变化被过度惩罚。"),
            ("大小：", "用最长边比例，适配“一”这样的扁字与“国”这样的方字；“大小”分值低时给出“撑到八成”或“收一点”的具体方向。"),
            ("倾斜：", "优先取所有近似水平线段（|dx| ≥ 1.25|dy| 且长度 ≥ 0.035）的加权角度偏差；没有可用横画且字高于宽时，才回退到点云主轴与竖直方向的夹角。"),
            ("抖动：", "原始路径长度 / 三点滑动平均后的路径长度 − 1；轻度平滑不会掩盖手写折笔，高频抖动会使该比值升高。"),
            ("回描：", "不同笔画之间，若后一笔有超过 40% 的点落在前一笔 2.2% 字宽的范围内，则计一对回描；同一笔内的自然转折不会被误判。"),
        ]
    )
    r.h2("8.4 分数到反馈")
    r.p("评价阈值只控制提示是否出现，不改变权重。主要触发条件如下：")
    r.table(
        ["维度", "触发条件", "反馈类型"],
        [
            ["结构", "低于 70 / 低于 83", "整体轮廓还可以再像一点 / 骨架有了，留意距离与长短"],
            ["笔画", "低于 85", "字形完整度达到阈值时说明“字形已经完整”并解释笔画分数偏低；未达到时才按用户笔数与标准笔数之差提示“少了/多了 N 笔”，或指出位置未对应"],
            ["笔顺", "低于 85 且存在逆序", "第 N 笔的先后顺序不对，先看一遍笔顺演示"],
            ["居中", "低于 82", "按偏移方向给“重心偏右上，向左下挪一点”"],
            ["大小", "低于 85", "小于 72% 提示撑到八成；其余提示收一点"],
            ["平稳", "低于 78", "回描 / 抖动 / 倾斜三种不同话术"],
        ],
        [1.6, 3.6, 10.8],
        font_size=8.6,
        bold_first_col=True,
    )
    r.p(
        "等级按总分分为“风骨初成（≥90）/ 落笔有度（≥80）/ 渐入佳境（≥70）/ 稳中求进（≥60）/ 慢慢来（<60）”。"
        "等级不是“书法水平”，只是当前这一字的规范度状态；最高等级也不意味着作品有艺术价值。"
    )
    r.code(
        "total = structure·0.35 + completeness·0.25 + order·0.15\n"
        "      + centering·0.10 + size·0.10 + stability·0.05"
    )
    r.h2("8.5 校准示例与局限")
    r.p(
        "以实际页面中的一次“国”为例：书写样本由标准笔顺中线驱动，得到总分 82，其中结构 65、笔画 100、笔顺 100、居中 96、大小 49、平稳 100"
        "（见图 1）。总分不低，但大小项单独暴露了“字偏小”的问题，且建议中确实出现了相应文案。"
        "这说明评分是一个可解释的多维提示器，而不是简单的“总分排名”。"
    )
    r.bullets(
        [
            "结构分与所选范字字体强相关：范字笔画粗细、起收与标准中线的差异会同时影响结构 IoU 与完整度匹配；换字体后同一笔迹的分数会变化。",
            "笔画匹配是一对一的启发式贪心，不处理连笔/草书的笔画合并；这是为保证 P0 阶段可解释性做的取舍。",
            "平稳度是辅助项，权重只有 5%；它无法真正判断“用力”“节奏”等书写体验。",
            "所有阈值来自设计推演与小规模合成样本校准，尚未使用大规模真人手写数据训练或统计标定；这是后续可改进的重点。",
        ]
    )
    r.h2("8.6 整体字形预检与足迹异常标记")
    r.p(
        "预检发生在六维加权之前，只增加提示而不拦截评分。早期规则只看“笔画数多于范字 + 2”或“足够笔画下结构分低于 8 且笔画完整度低于 10%”，"
        "对密集乱涂过于宽松：密集墨迹可以盖住范字轮廓，使结构分不低，而一笔连续乱画又达不到笔画数门槛。"
    )
    r.bullets(
        [
            "笔画数：用户笔画数 > 标准笔画数 + 2 时直接提示“笔画数明显多于范字”。",
            "形状与匹配：达到至少一半标准笔画后，结构分 < 35 且完整度 < 35%，或完整度 < 20% 时提示“整体轮廓与范字差异很大”。",
            "墨迹总量：把用户笔画与标准中线分别归一化后，比较总路径长度；用户墨迹长度超过范字 2.2 倍且完整度低/结构低，或只写了一两笔但长度超过 2.8 倍时，提示“笔画反复涂画、墨迹明显多于范字”。",
            "笔顺：笔画匹配完整度 ≥75% 且笔顺分 ≤50（明显先后颠倒）时，即使形状基本正确也提示“字形基本写出来了，但前后笔顺与范字差异较大，建议按笔顺重写”。笔顺同时本来就在六维总分中占 15%，本次让它也进入异常预检。",
            "足迹回算：HistoryPage 对保存的每条 Attempt 重新调用同一套预检（旧记录没有 needsRewrite 字段也能判断），在“规范分”左边显示红色三角感叹号；符号带有“异常，建议重写”的无障碍文本与悬停提示。",
            "边界：这是基于笔画几何的启发式检测，不是 OCR 或书法评价；阈值需要更多真实涂鸦样本校准，仍可能出现漏报或误报。",
        ]
    )


def sec_matching(r: Report) -> None:
    r.h1("9. 字风匹配引擎")
    r.h2("9.1 固定测字集")
    r.p(
        "测字集固定为 10 个字，覆盖独体、左右、上下、全包围与半包围，避免用户只写自己擅长的结构而把匹配变成“挑样本”。"
        "每个字都具备标准笔顺数据，十种字体都覆盖这些字形。"
    )
    r.table(
        ["字", "结构", "标准笔画数", "字", "结构", "标准笔画数"],
        [
            ["永", "独体", "5", "和", "左右", "8"],
            ["山", "独体", "3", "思", "上下", "9"],
            ["水", "独体", "4", "字", "上下", "6"],
            ["明", "左右", "8", "国", "全包围", "8"],
            ["林", "左右", "8", "同", "半包围", "6"],
        ],
        [1.4, 2.2, 2.0, 1.4, 2.2, 2.0],
        font_size=8.8,
        bold_first_col=True,
        align_first=True,
    )
    r.p(
        "匹配以用户写下的十组笔迹为样本，而不是用系统重新描红的结果；用户可以选择“看一眼范字”，但界面会提示这会带入范字风格。"
        "测字的目的不是测试记忆，而是留下足够多、结构多样的“平时手写”样本。"
    )
    r.h2("9.2 比对流程")
    r.steps(
        [
            "对每个测字，将保存的 Stroke 重新归一化并栅格化为 200×200 用户遮罩；同一字的用户遮罩只生成一次。",
            "对十种展示字体分别渲染同一字的字形，归一化与裁剪方式与评分器一致；参照遮罩按“字 + 字体”缓存。",
            "对用户遮罩与每一个参照遮罩计算容差 F1：用户墨迹需落在参照墨迹 3 px 内、参照墨迹需落在用户墨迹 3 px 内，再取精确率/召回率的调和平均。",
            "对十个字的分数做等权平均，按匹配度降序输出所有字体；严格保留 匹配度 > 50 的字风用于展示；等于 50 不算。",
            "把 avgStructure（十个字结构分的平均）与匹配列表一起写入 MatchReport，供结果页并列展示。",
        ]
    )
    r.h2("9.3 容差校准")
    r.p(
        "匹配度的核心参数是“墨迹容差”。它决定了用户手写与字模之间多大的空间偏差仍被视为“同一笔形”。"
        "项目用十个测字的标准中线合成了基准样本，比较了不同容差下的结果。下表是校准过程，不是对真人笔迹的统计结论："
    )
    r.table(
        ["墨迹容差", "最高匹配度", "> 50% 的字风数", "观察"],
        [
            ["3 px", "64.1%", "6", "区分度最高，选用；可以区分宋、黑、行草与草书"],
            ["4 px", "71.4%", "8", "开始把多种差异较大的字风也纳入"],
            ["6 px", "81.0%", "10", "几乎所有字体都过门槛，推荐失去筛选意义"],
            ["8 px", "88.4%", "10", "过于宽松，不适合作为推荐门槛"],
        ],
        [2.2, 2.6, 3.2, 8.0],
        font_size=8.8,
        bold_first_col=True,
    )
    r.p(
        "最终采用 3 px。在实际页面验收中，以标准中线驱动十个测字时，最接近的字风为霞鹜文楷（64%），另一个结果是 5 条“同路字风”卡片，"
        "另有 4 种字风低于 50% 门槛而被过滤（见图 4）。这说明门槛在起作用，也说明结果会随笔迹变化，不是预设的固定答案。"
    )
    r.h2("9.4 结果呈现")
    r.figure(
        "screenshot-match.png",
        "字风测评结果：上方给出最接近的字风与匹配度；下方列出其他超过 50% 的字风；结构均分与匹配度并列。",
    )
    r.p(
        "结果页的信息结构是刻意的：标题说“你的笔意近于某字体”，但紧接着用“像某种字体，不等于已经写得规范”提醒用户；"
        "结构均分（本轮为 55）与匹配度（64%）并置，避免把“像某字体”误读成“写得很好”。当没有字体超过 50% 时，结果页显示"
        "“你的笔意，还在成形”，而不是强行给一个不成立的第一名。"
    )
    r.h2("9.5 选择、重测与数据关系")
    r.bullets(
        [
            ("会话：", "每次测字使用新的 matchSessionId；本次尝试都带 sessionId。重新测字会开启新会话，旧尝试与旧报告留在足迹中，不会污染新结果。"),
            ("选它练：", "结果页的按钮把 fontId 写入偏好并跳回页练习；下一次进入页练习，范字与字库高亮都切换为新字体，随后再选下一页的字。"),
            ("报告：", "MatchReport 中保留所有字体的 similarity 与 charSimilarities；页面用 qualifiedMatches 再过滤展示，因此阈值可审计。"),
            ("重测：", "结果页与测字页都提供“重新测字”；确认后开启新的会话并清空本轮界面状态，上一次报告仍然可被历史导出包含。"),
        ]
    )
    r.h2("9.6 局限")
    r.bullets(
        [
            "匹配只能说明“笔形更接近哪一款字体”，不能判断书写质量、笔画顺序以外的风格特征，更不能推断性格。",
            "十字样本对风格的代表性有限；如果用户刻意模仿或只写得很整洁，结果会向某些印刷字体集中。",
            "3 px 容差对鼠标输入较严，可能出现“没有字体超过 50%”的结果；页面已准备专门的无可匹配状态，不强行推荐。",
            "当前只比较 10 款字体与 40 个练习字；扩展字体与字集时需要重新做容差校准并更新字体子集。",
        ]
    )


def sec_pages(r: Report) -> None:
    r.h1("10. 页面实现与工程质量")
    r.h2("10.1 路由与页面状态")
    r.p(
        "应用是单页 Web 应用，不用路由库；useHashRoute 读取 #/home、#/sheet、#/match、#/fonts、#/history，旧 #/practice 会重定向到 #/sheet，hashchange 时切换页面并回到顶部。"
        "hash 路由不依赖服务器重写规则，静态托管更稳；Service Worker 的 navigateFallback 仍保留了 index.html 回退。"
    )
    r.p(
        "页练习保留 pageChars、usedChars、pickedChars、positions、statuses、frameGuideSize 等本地状态，并由 SheetSession 与 SheetLayout 分别持久化每课已排字与每字格位。"
        "frameGuideSize 是当前页的相对框/范字缩放档位（×0.33–×2.00）；调整时只把本页已显示字格的 size 乘上倍率并保存，隐藏字格保持原样，每页开始回到 ×1.00。"
        "每个 SheetCell 用 ref 保存当前 Attempt 元数据与评分序号；每次新笔画都会递增序号，异步评分返回时若序号已过期就丢弃，避免快速落笔或切换页面时的竞态。"
    )
    r.h2("10.2 自动保存、撤销与重写语义")
    r.bullets(
        [
            "第一笔落笔时创建 Attempt（id 与 createdAt）；后续每一笔沿用同一 id，只在评分完成后 upsert。",
            "评分调用 computeScore 后更新页面并写入 Context；Context 的写入链使用 Promise 队列串行化，避免“先写后完成”的覆盖。",
            "撤销减少一笔并重新评分同一 Attempt；如果撤到零笔，删除当前记录并把工具栏恢复为不可用状态。",
            "重写先保存当前记录的快照，再开始新的 Attempt；足迹页因此能看到同一个字不同轮次的分数变化。",
            "本页进行中锁定字帖与字体选择，避免同一页的格子使用不同参照；结束本页回到选字后可以换字帖/范字，再建下一页。",
        ]
    )
    r.h2("10.3 测字页与并发处理")
    r.p(
        "测字页按当前 matchSessionId 过滤 attempts，并用 Map 取每个字 updatedAt 最新的记录。完成十字后，beginCompare 时先把十字 Attempt 快照成有序数组，"
        "再逐个字 × 字体计算；比对期间画布、切换、撤销与重写全部禁用，让用户看到明确的进度条而不是“算到一半的数据被改了”。"
        "匹配引擎在每个字处理完后用 requestIdleCallback（不支持时退回 setTimeout）让出主线程，避免页面卡死。"
    )
    r.p(
        "在本地 Windows + Microsoft Edge 的实测中，十个字 × 十种字体共 100 组比对，冷启动约 565 ms、字体已加载后的热态约 535 ms（无 GPU 的 headless 环境，数据来自标准中线样本）。"
        "对在线用户而言，这个时间与进度条共同构成一个可接受的“等待一次结果”的反馈。"
    )
    r.h2("10.4 字库、足迹与数据页")
    r.bullets(
        [
            ("字库：", "FONT_GROUPS 控制分类筛选；每张 FontCard 只应用对应字体到“永”和“见字如面”，其余文字维持界面宋体；设为范字后，页首 specimen 卡与下一次页练习同步更新。"),
            ("足迹：", "统计由 attempts 计算；最近 18 次评分的 SVG 曲线按 updatedAt 绘制；记录卡用 MiniStrokePreview 将保存的笔迹重新栅格化为 96×96 缩略图，而不是依赖原画布截图；每条记录按当前规则重新做异常判断，明显乱涂时在“规范分”左边显示红色三角。"),
            ("导出/导入：", "导出使用 Blob 下载；导入先读文本、JSON.parse、validateImportedBundle，再整库替换；错误给出中文可操作提示。"),
            ("清空：", "清空按钮需要内联二次确认；清空 attempts 与 reports 但保留 prefs，符合“重置练习记录但保留使用习惯”的预期。"),
        ]
    )
    r.figure(
        "screenshot-history.png",
        "足迹页：练习概况、规范分趋势、本地数据卡片与最近的笔迹记录；图中为一次真实流程留下的 11 条记录。",
    )
    r.h2("10.5 字库与笔顺资源的生成")
    r.p(
        "仓库里的 scripts/build_assets.py 承担三类工作：从 @expo-google-fonts 的 TTF 提取 10 款展示字体子集和 2 个界面字体子集；"
        "提取 40 个练习字的标准中线与轮廓；复制每款字体与 Arphic 的授权文本。展示字体子集只包含 43 个用到的字（40 个练习字 + 见、如、面），"
        "每个仅约 4–9 KB；界面字体会扫描 src 中所有中文，保证每句界面文案都有字形，两个文件各约 158–161 KB。"
    )
    r.p(
        "scripts/build_icons.py 用 Noto Serif SC semibold 的“见”字形生成 192/512/maskable 图标、Apple Touch Icon、favicon.ico 与 favicon.svg，"
        "图标内部的细边、朱砂背景与图形设计均由本项目自写。完整字库包并不进入站点，仅在构建期存在。"
    )
    r.h2("10.6 代码质量与协作约定")
    r.bullets(
        [
            "TypeScript 严格模式、noUnusedLocals / noUnusedParameters；类型集中在 src/lib/types.ts。",
            "ESLint 9 + typescript-eslint + React Hooks 规则；当前 0 error / 0 warning。",
            "纯逻辑测试与组件解耦；Vitest 共 7 个测试文件、30 个测试（LCS、笔画匹配、顺序逆序、倾斜、抖动、日期与连续天、范字大小与笔触粗细参数钳制、笔触 CSS 宽度（3px 下限与 180% 上限）、整体字形预检（含墨迹比例、低完整度规则与笔顺颠倒）、整页小格位置与尺寸约束及旧布局迁移、快速排版网格、每课已排字过滤与剩余字计算、选页进度保存/清空、字形完整度判定与未写排除）。",
            "文档与常量保持同步：评分权重用 SCORE_WEIGHTS 单一来源；匹配门槛用 MATCH_THRESHOLD 单一来源；页面标题与文案中的数字从实现读取或与其一致。",
            "没有使用 UI 组件库或模板；CSS 使用自定义属性集中管理颜色、字号与间距；媒体查询覆盖 1180、900、760、640、480 等关键宽度。",
            "全部第三方资源在 README、THIRD_PARTY_NOTICES.md、docs/第三方资源与许可清单.md 与站内版权弹窗重复明示——合规信息不依赖单一入口。",
        ]
    )


def sec_testing(r: Report) -> None:
    r.h1("11. 测试与验收")
    r.h2("11.1 测试策略")
    r.p(
        "项目把测试分成三层：第一层是纯逻辑单元测试（算法与日期格式化）；第二层是类型检查、Lint 与生产构建；"
        "第三层是使用 Playwright Core 驱动 Microsoft Edge（Chromium）进行的端到端验收，覆盖桌面、移动端模拟、触摸、导入导出与离线。"
        "验收既检查功能是否“点得动”，也检查数据是否真的落盘、门槛是否真的生效。"
    )
    r.h2("11.2 自动化检查结果")
    r.table(
        ["检查", "命令", "结果"],
        [
            ["类型检查", "npm run typecheck（tsc --noEmit）", "通过，无错误"],
            ["规范检查", "npm run lint（ESLint 9）", "通过，0 error / 0 warning"],
            ["单元测试", "npm run test（Vitest 4.1.12）", "7 个文件、30 个测试全部通过"],
            ["生产构建", "npm run build（Vite 7.3.8）", "通过；PWA 生成 44 个预缓存条目，约 1027 KiB"],
        ],
        [2.2, 6.3, 7.5],
        font_size=8.7,
        bold_first_col=True,
    )
    r.p(
        "单元测试包括：LCS 对乱序、缺省与空序列的处理；两笔标准字形的完整度、逆序与缺笔；远距离笔画不匹配；倾斜横画、平稳横竖与锯齿路径的平稳度指标；"
        "日期格式化与连续习字天数（含跳过一天的中断）；范字厘米值与笔触粗细钳制；笔触 CSS 宽度的 3px 下限与 180% 上限；整体字形预检的未完成/异常/正常样例、墨迹长度比例与低完整度规则；整页小格默认布局、尺寸与边界钳制以及旧布局迁移；每课已排字过滤、剩余字计算、无效数据回退与选页进度保存/清空。"
    )
    r.h2("11.3 端到端验收")
    r.table(
        ["场景", "操作与观察", "结果"],
        [
            ["统一页练习", "从主页进入“习字”；访问旧 `#/practice`；检查页面标题与选字面板", "通过；`#/practice` 重定向到 `#/sheet`；原单字页不再单独路由；主页剩 4 张入口卡，导航“习字”指向页练习"],
            ["本页选字规则", "初次进入读取 10 个剩余字；检查“写这一页”在 0 选中时禁用；点“全选剩余”；只选“二”", "通过；初始 10 个、全选计数 10；只选 1 个时仍可开始；本页只显示选中的格"],
            ["单字页分析", "只选“二”，写完两笔后点确定", "通过；弹出「二」的本字评析，关闭后本课剩余从 10 变为 9，本页选中的字移出剩余"],
            ["多字页与进度", "剩余 9 字全选，写一格后点确定；提示未完成时选择结束；关闭分析", "通过；出现整页逐格分析；关闭后 10 个字全部移出剩余，显示本课完成；点“重新开始这一课”回到 10 个剩余字"],
            ["选页进度持久化", "完成“二”后刷新页面；切到另一帖再切回", "通过；刷新后仍剩 9 字；不同字帖的选页进度相互独立；当前未结束页面的选字不记入进度"],
            ["撤销 / 重写", "在同一格追加笔画后撤销；重写后画布清空，足迹保留上一版本", "通过；撤销回到上一分数，重写生成新 Attempt"],
            ["模式与笔画", "切换描红/默写、五支笔；已写笔画颜色与粗细不变，后续笔画使用新笔", "通过；笔种与模式按偏好保存，已写笔画不被重绘"],
            ["测字页米字格大小与范字", "在测字页检查滑块标签与值，把「米字格大小」从 50% 调到 30%，再拖右下角手柄；打开“看一眼范字”，检查范字相对格子的位置与大小", "通过；标签为「米字格大小」，50% 时单格 206px、30% 时 124px（1440 视口），手柄缩放后滑块同步；范字在 30% 与 50% 下都居中且占格宽 94%，随米字格缩放；移动端无横向溢出"],
            ["测字米字格自由排版", "测字页拖动米字格画面并拖右下角缩放；刷新；点击开始书写再写一笔；停笔检查手柄与布局", "通过；默认一个空白米字格（1440 桌面约 259×259px，390 手机约 169×169px）；拖动与缩放写入 localStorage 的 match:cell；刷新后位置和大小保留；开写时手柄隐藏、停笔后恢复；没有第二个格子，默认不显示范字"],
            ["测字响应式适配", "对比 820×1180 触屏 iPad 改动前后；检查 1440、1920、1366、1280 桌面与 390、360 手机的纸面尺寸、工具摆位与横向溢出", "通过；iPad 820×1180 截图与几何数据前后一致（纸 544×755、格 271px）；1440 桌面左侧纸 520×722 + 右侧 220px 工具列，格 259px、页高 1022；1920 纸 540、格 269、页高 1080；1366 格 239；1280 格 196；各桌面无横向溢出；390 手机纸 340×472、格 169px、页高 1597（原 1666），360 格 154px、无横向溢出"],
            ["笔触圆点与实际线宽", "分别在铅笔 100%、马克笔 100%/60%/180%、钢笔 100% 下读取圆点直径；再用中性笔 100%/180% 写单笔，量取框内线宽与保存的 widthCss", "通过；圆点与笔架色点、实际线宽使用同一 CSS 公式：铅笔 100% 3px、钢笔 4px、马克笔 100% 8px、60% 4.8px、180% 14.4px；中性笔 100% 圆点 4px、实测框内线宽约 3.93px；180% 圆点 7.19px、实测约 6.84px；Attempt 中 widthCss 分别为 4 / 7.2；移动端无横向溢出"],
            ["字与框联动", "选单字页后把「字与框大小」从 ×1.00 调到 ×2.00 再调回；拖右下角；检查格宽与范字相对比例、手机/笔记本一屏和未选字格", "通过；格宽约 26.9% → 53.7% → 26.9%，范字（`guideFitToCell`）与格子同比例缩放；拖右下角后范字仍贴合；1366×768 与 390×844 缩放后仍一屏；重选后未选字格的 26.9% 不被改动"],
            ["开写 / 停笔", "未开写时在格子内模拟拖动；点击开始后写一笔；停笔后检查手柄与按钮", "通过；开始前画布 pointer-events 为 none；开始后手柄隐藏并可生成 Attempt；停笔后恢复“开始书写”与布局手柄"],
            ["每字格位沿用", "选“二”组成单字页（本课索引 1），检查格子位置；拖动/缩放并刷新；开写后检查手柄", "通过；格子按该字在本课保存的位置出现（约 50%/13%、宽 27%）；拖动/缩放后刷新保留；开写后缩放手柄隐藏"],
            ["快速排版", "选“一、三、大、山、火”5 个字后点「快速排版」；检查字格位置/大小、未选字格、localStorage 与开写后的按钮", "通过；第一行 18/50/82%、第二行 34/66%，行 y 37.78/62.22，大小 27%；未选字格不动，布局保存；开写后按钮隐藏、停笔后恢复"],
            ["笔顺异常", "用「十」做对照：先横后竖（标准顺序）与先竖后横（反序）各写一次", "通过；反序时笔顺分 50、完整度 100%、结构 65，标为异常并提示“字形基本写出来了，但前后笔顺与范字差异较大”；标准顺序笔顺 100、总分 83，不标异常"],
            ["一屏布局", "在 1440×900、1366×768、820×1180 与 390×844 检查主页、选页面板与统一后的页练习", "通过；主页、选字与页练习均无页面纵向滚动与横向溢出；手机选字页与页练习 `scrollHeight = innerHeight = 844`；短屏媒体查询收窄纸面使 1366×768 也保持一屏"],
            ["整体字形预检", "在「一」上连续写 4 笔异常短划；在「秋」上写一条跨格的密集连续涂画；检查分数、异常标签与提示原因", "通过；「一」仍显示分数 22，分数旁出现「异常，建议重写」；「秋」涂画得到 50 分并标为“笔画反复涂画、墨迹明显多于范字”；Attempt 照常保存"],
            ["足迹异常标记", "在「火」写正常四笔、在「秋」写密集涂画，进入足迹；再删掉 IndexedDB 中的旧 needsRewrite 字段并刷新", "通过；正常「火」无标记；「秋」在“规范分”左边出现红色三角，aria-label 为“异常，建议重写；规范分 50 分”；删除旧字段后仍由重新计算显示标记；390px 手机无横向溢出"],
            ["小格缩放", "在 390×844 触摸上下文拖动小格右下角；检查格宽、本地布局与后续触摸书写", "通过；格宽 27% → 约 37.8%，size 写入本机并在刷新后保留；格内范字与田字格同步缩放；开写后触摸书写得到 82 分"],
            ["书写框双击保护", "在 390×844 触摸上下文中快速连点书写框两次，监听第二次 touchend 的 defaultPrevented 与 visualViewport.scale", "通过；第二次 touchend 被取消（[false, true]），scale 保持 1；html/body touch-action=manipulation、活动画布 none；快速触摸书写仍能评分"],
            ["长按与选区保护", "在 390×844 触摸上下文长按页面标题 800ms；再对标题派发 contextmenu/selectstart、对滑块派发 contextmenu；检查选区、默认行为与控件", "通过；长按后 getSelection() 为空；标题的 contextmenu/selectstart 均 prevented，滑块的 contextmenu 未拦截；body 与标题 user-select=none、滑块为 text；开始按钮、范字滑块与双击书写仍正常"],
            ["四帖与 40 字", "在字帖选择与选页面板检查分帖数量与字数；切到第三、第四帖读取剩余字与笔画数", "通过；共 4 帖、40 字；第三帖「常用」天/地/上/下/中/文/子/女/日/月，第四帖「自然」风/雨/云/电/雷/雪/花/草/叶/星；新字与笔顺数据正常加载"],
            ["完成确认与最终分析", "「二」只写一横时点确定；把两横连成一笔写出完整字形后点确定", "通过；只写一横时字形完整度 0%，出现“字形未写完整”的继续/结束询问，结束后单字评析按 0.7 折算（18 → 13）；一笔连写完整字形时字形完整度 100%，不出现未完整提示，仍可评分；判定不再使用笔数"],
            ["字形完整度判定", "检查完整与缺笔的「一/二/三/十/人/山」及「二」一笔连写；比较旧的 6px 容差与新的 18px 容差×墨迹长度比", "通过；完整「一/三/十/人/山」分别为 99/100/97/96/100，两笔与一笔连写完整的「二」均为 100，均不弹未完整；局部/缺笔：二上横0、三上+下63、十横23、人撇12、山缺底横80，均低于85；修正了旧版把完整「三/十/人/山」判成 56/76/22/67 的误报"],
            ["字体切换", "选页阶段可选范字；开始本页后检查字体与字帖选择的状态", "通过；字体偏好保存在本机；进入本页后字帖与字体选择置灰，回到选字后恢复可操作"],
            ["完整测字流程", "十个字依次书写并完成比对；核对门槛、卡片数、结构均分", "通过；示例最接近霞鹜文楷 64%，展示 1 张主结果 + 5 张同路字风，4 种未过门槛被过滤"],
            ["选择范字", "在结果页点“选它练”；回到页练习检查字体选择器与字库当前范字", "通过；设置持久化，回到页练习后范字同步"],
            ["导出 / 导入 / 重载", "导出一条记录的 JSON，在全新浏览器上下文导入并刷新；点击清空并确认", "通过；记录数 1→1→0，导入/清空提示清晰"],
            ["触摸书写", "在 390×844、hasTouch 的移动上下文中用 CDP 触摸事件书写一笔", "通过；得到 85 分并自动保存"],
            ["移动端右滑保护", "在 390×844、hasTouch 下模拟落笔期间触发历史返回、连续两笔与普通返回；再用真实 CDP 触摸写一笔", "通过；落笔中返回仍留在页练习，普通返回仍可回主页/其他页；真实触摸书写仍可评分"],
            ["响应式", "在 1440×900、1366×768、820×1180、390×844 检查主页、选页与页练习的横向滚动和纵向溢出", "通过；各视口无横向滚动；页练习通过短屏纸面缩放保持一屏；选字卡在窄屏 5 列排布"],
            ["离线 PWA", "生产预览加载后等待 Service Worker 激活；断网刷新并切到字库页", "通过；页面、界面字体与 10 张字库卡片均在断网下加载；离线测试截图已留存"],
            ["帮助 / 版权弹窗", "从顶栏打开帮助，转入版权与致谢；确认 10 种字体与 10 条许可链接", "通过；弹窗可关闭，字体列表与本地许可文件存在"],
        ],
        [2.4, 7.8, 5.8],
        font_size=8.1,
        bold_first_col=True,
    )
    r.h2("11.4 原设计验收要点对照")
    r.table(
        ["设计文档验收要点", "本作品的实现与证据", "结论"],
        [
            ["纯前端：断网可用，无任何后端请求", "无后端；无运行时网络请求；Service Worker 预缓存 44 项；断网刷新与字库页验证通过", "满足"],
            ["书写：鼠标/触屏均可逐笔书写，记录坐标与时间", "Pointer Events；Stroke.points{x,y,t}；鼠标与 CDP 触摸模拟均通过，触摸示例得 85 分", "满足"],
            ["笔刷：5 种等宽笔可切换，不影响已写字", "BRUSHES 5 组等宽配置；每笔保存自己的 brush 与解析后的 width；切换笔种/笔触后旧笔不变；页练习另有字与框联动缩放与笔触粗细控制，测字页使用米字格大小滑块", "满足"],
            ["评分：总分 + 6 分项 + 可操作提示", "六维权重+总分；每维独立圆整；建议最多 3 条；等级文案与阈值", "满足"],
            ["匹配：测字后列出 >50% 字体，可选中切换范字", "qualifiedMatches 严格 >50；结果页 1+5 张卡片示例；选它练写入偏好并回到页练习", "满足"],
            ["合规：字体均为可商用开源授权", "10 款 SIL OFL 1.1 + 界面 Noto Serif SC；本地授权文本齐全；笔顺数据 Arphic 标注", "满足"],
        ],
        [4.6, 9.0, 2.4],
        font_size=8.4,
        bold_first_col=True,
    )
    r.h2("11.5 课程打包要求核对")
    r.table(
        ["课程要求", "当前状态", "说明"],
        [
            ["所有源代码和相关资源", "已具备", "src、public、字体子集、笔顺 JSON、构建配置与资源生成脚本"],
            ["作品设计和开发文档", "已具备", "本文件 + docs/见字_设计与开发文档.docx；另见 docs/ 下的独立 Markdown 说明"],
            ["AI 使用说明", "已具备", "本文件第 15 章 + docs/AI使用声明.md；如实列出使用哪些 AI、AI 做了什么、项目作者做了什么"],
            ["部署和运行说明", "已具备", "本文件第 13 章 + docs/部署与运行说明.md + deploy/nginx.conf / nginx-jianzi.conf / nginx-jianzi.live.conf + Dockerfile"],
            ["小组人员、分工、贡献比例", "待填写", "见第 16 章与 docs/团队分工与贡献.md；提交前必须补齐"],
            ["第三方模板 / 资源 / 库明示", "已具备", "站内版权弹窗 + 第 14 章 + THIRD_PARTY_NOTICES.md + 本地许可文本"],
            ["线上部署", "已上线", "https://jianzi.wwyl-room.cn/；Ubuntu 22.04 + Nginx 1.18 + Let's Encrypt；2026-12-25 验收通过"],
        ],
        [4.5, 2.3, 9.2],
        font_size=8.4,
        bold_first_col=True,
    )
    r.h2("11.6 测试局限")
    r.p(
        "端到端验收由开发期 Playwright 脚本在无头 Microsoft Edge 中完成，触摸是 CDP 模拟而非真实手机屏幕；"
        "不同浏览器对 Canvas 抗锯齿、字体渲染与 pointer 事件合并的细微差异可能影响分数的小数位，但不改变整数展示的等级与提示逻辑。"
        "组员应在提交前用至少一台真实手机与两种浏览器重做一次书写、测字、离线与数据导出验证，并在 AI 声明/分工表中记录实际测试范围。"
    )


def sec_performance(r: Report) -> None:
    r.h1("12. 性能、隐私与离线")
    r.h2("12.1 资源与性能数据")
    r.table(
        ["指标", "实测 / 构建结果", "说明"],
        [
            ["主 JS", "约 411 KB（gzip 约 140 KB）", "React + 应用逻辑 + 笔顺 JSON；没有图表库与 UI 库"],
            ["CSS", "约 109 KB（gzip 约 19 KB）", "包含所有页面、响应式、字体定义与设计系统"],
            ["展示字体子集", "10 个，每个约 4–9 KB", "只含 43 个用到的字形；比完整字体包小数百倍"],
            ["界面字体子集", "2 个，约 158–161 KB", "覆盖所有界面中文；regular + semibold"],
            ["离线预缓存", "44 项，约 1027 KiB", "首次访问后预缓存所有壳资源与字体/图标/许可"],
            ["100 组字风比对", "热态约 535 ms；冷态约 565 ms", "Windows / Edge / headless / 标准中线样本；实际设备会不同"],
            ["单字评分", "毫秒级（200×200 栅格与两次距离变换）", "用户笔迹每笔松开即评；不阻塞输入"],
        ],
        [3.0, 6.0, 7.0],
        font_size=8.5,
        bold_first_col=True,
    )
    r.p(
        "站点没有首屏大图（纸面颗粒由代码与内联 SVG 噪声生成）、没有图标字体、没有在线字体阻塞；所有展示字体按需加载，"
        "当前字体的加载会用字体加载事件触发一次重绘，超时为 2.6 秒，超时后以系统衬线兜底，不阻塞书写。"
    )
    r.h2("12.2 隐私")
    r.bullets(
        [
            "无账号、无 cookie、无第三方分析、无网络 API；运行时网络请求数为 0。",
            "笔迹只存于当前浏览器 IndexedDB / localStorage；服务器看不到任何用户数据。",
            "字体来源、Arphic 许可等外部链接仅在用户主动点击时打开，不加载远程资源；断网时这些链接不可用，但应用本身仍然可用。",
            "导出 JSON 由用户自行保管；导入前会校验 app 标记与字段结构，并限制 8 MB；清空操作需要二次确认。",
        ]
    )
    r.h2("12.3 离线的实际验证")
    r.p(
        "在生产预览（npm run preview）中，Service Worker 注册成功并处于 active / controller 状态；预缓存属于 workbox-precache，断网后刷新页面，"
        "首页、字体（document.fonts.check 为真）、字库页的 10 张卡片和本地数据均正常加载，没有出现字体回退或页面壳缺失。"
        "这项能力在普通 HTTP 域名下会因浏览器安全策略而不可用，所以部署文档要求 HTTPS。"
    )
    r.h2("12.4 性能与隐私方面的取舍")
    r.bullets(
        [
            "没有引入 Web Worker：100 组比对在当前设备上约半秒，主线程分片让出已足够；若扩到 20 种字体或 50 个测字，应把匹配移到 Worker。",
            "图片全部以 Canvas 重绘或 SVG 内联，不请求网络图片；换来的代价是首屏 CSS 与 Canvas 绘制逻辑比模板化方案重，但可离线、可定制。",
            "笔迹点只做空间抽稀，不存整帧截图；导出文件体积随笔画采样密度增长，因此对单文件导入设置了 8 MB 上限。",
        ]
    )


def sec_deployment(r: Report) -> None:
    r.h1("13. 部署与运行")
    r.p(
        "本作品是纯前端静态站点；构建产物 dist/ 包括 HTML、带 hash 的 JS/CSS/字体、图标、manifest、Service Worker 与授权文本。"
        "服务器只需要一个静态文件服务；不需要 Node 常驻进程、后端接口或数据库。完整操作见 docs/部署与运行说明.md。"
    )
    r.h2("13.1 本地运行")
    r.code(
        "npm ci                 # 安装依赖（Node.js ≥ 20.19）\n"
        "npm run dev            # 开发预览 http://127.0.0.1:5373\n"
        "npm run typecheck      # 类型检查\n"
        "npm run lint           # ESLint\n"
        "npm run test           # Vitest（30 个测试）\n"
        "npm run build          # 生成 dist/\n"
        "npm run preview        # 预览构建产物 http://127.0.0.1:4173"
    )
    r.h2("13.2 Nginx 静态托管")
    r.steps(
        [
            "本地执行 npm ci && npm run build，得到 dist/。",
            "服务器安装 Nginx，建立站点目录（例如 /var/www/jianzi）。",
            "将 dist/ 的内容上传到该目录；不要多套一层 dist 目录。",
            "把 deploy/nginx.conf 复制到 /etc/nginx/conf.d/ 并按需要修改 server_name 与 root；执行 nginx -t 后 reload。",
            "配置域名解析与 HTTPS 证书（如 certbot），确认 80 自动跳转 https。",
            "在浏览器检查首页、Service Worker、离线刷新与版权弹窗。",
        ]
    )
    r.code(
        "# 本地\nnpm ci && npm run build\nscp -r dist/* user@your-server:/var/www/jianzi/\n\n"
        "# 服务器\nsudo cp deploy/nginx.conf /etc/nginx/conf.d/jianzi.conf\nsudo nginx -t && sudo systemctl reload nginx\n"
        "sudo apt install -y certbot python3-certbot-nginx\nsudo certbot --nginx -d your-domain.example"
    )
    r.h2("13.3 Docker 方案")
    r.p(
        "仓库提供 Dockerfile：先把 dist/ 构建好，再 docker build 成只含 Nginx 与静态文件的镜像；适合服务器已安装 Docker、"
        "希望用容器隔离静态服务的场景。正式站点仍建议在容器前放置 HTTPS 入口。"
    )
    r.code("npm ci && npm run build\ndocker build -t jianzi .\ndocker run -d --name jianzi -p 8080:80 --restart unless-stopped jianzi")
    r.h2("13.4 当前线上状态")
    r.p(
        "2026 年 12 月 23 日，站点已正式部署到 https://jianzi.wwyl-room.cn/：服务器为 47.106.126.128（Ubuntu 22.04），"
        "Nginx 1.18.0，静态根目录 /var/www/jianzi；使用独立的 Nginx server block /etc/nginx/conf.d/jianzi-wwyl-room.conf，"
        "Let's Encrypt 证书由 certbot 管理并自动续期，certbot renew --dry-run 已通过，HTTP 301 跳转 HTTPS。原有 wwyl-room.cn 的 My-Room 站点与 "
        "xunjian.wwyl-room.cn 配置保持不变。"
    )
    r.p(
        "线上已经验证：首页标题与页面正常；界面字体与十款展示字体可加载；manifest.webmanifest、sw.js 与 licenses 资源可访问；"
        "Service Worker 激活后断网刷新仍可进入练字页与字库页；在断网状态下描红书写得到 85 分并显示“已自动存于本机”；"
        "原有 My-Room 站点仍返回 200。部署公钥被加入 root 的 authorized_keys 以便后续更新，如不再需要自动部署可将其移除并轮换密码。"
    )
    r.p(
        "后续更新只需在本地重新构建并同步 dist/ 内容，再 reload Nginx；证书续期由 certbot 定时任务管理，不需要每次部署重新申请。"
    )
    r.callout(
        "PWA 的 Service Worker 只在 HTTPS 或 localhost 下注册；若服务器暂时只有 HTTP，页面的书写、评分、存储仍可用，但离线缓存与安装到桌面不会生效。"
        "因此本作品的正式验收建议在 HTTPS 域名或 localhost 上进行。",
        lead="部署提醒 · ",
    )


def sec_third_party(r: Report) -> None:
    r.h1("14. 第三方资源与许可")
    r.p(
        "本章是随作品提交的第三方资源明示。更细的版本、包名与来源链接见 THIRD_PARTY_NOTICES.md 与 docs/第三方资源与许可清单.md；"
        "所有字体与数据授权文本都放在 public/licenses/，构建后位于 /licenses/，并可从站内“字库 → 版权与致谢”弹窗打开。"
    )
    r.h2("14.1 字体资源")
    r.table(
        ["字体", "来源 / 用途", "授权与本地文本"],
        [
            ["霞鹜文楷（LXGW WenKai TC）", "范字与字风比对；默认范字", "SIL OFL 1.1；lxgw-wenkai.txt"],
            ["马善政楷书（Ma Shan Zheng）", "范字与字风比对", "SIL OFL 1.1；ma-shan-zheng.txt"],
            ["龙藏体（Long Cang）", "范字与字风比对", "SIL OFL 1.1；long-cang.txt"],
            ["志莽行书（Zhi Mang Xing）", "范字与字风比对", "SIL OFL 1.1；zhi-mang-xing.txt"],
            ["刘建毛草（Liu Jian Mao Cao）", "范字与字风比对", "SIL OFL 1.1；liu-jian-mao-cao.txt"],
            ["站酷小薇体（ZCOOL XiaoWei）", "范字与字风比对", "SIL OFL 1.1；zcool-xiaowei.txt"],
            ["思源宋体（Noto Serif SC）", "范字与字风比对；界面宋体 regular/semibold 子集", "SIL OFL 1.1；noto-serif-sc.txt / noto-serif-sc-ui.txt"],
            ["站酷庆科黄油体（ZCOOL QingKe HuangYou）", "范字与字风比对", "SIL OFL 1.1；zcool-qingke-huangyou.txt"],
            ["站酷快乐体（ZCOOL KuaiLe）", "范字与字风比对", "SIL OFL 1.1；zcool-kuaile.txt"],
            ["思源黑体（Noto Sans SC）", "范字与字风比对", "SIL OFL 1.1（保留字体名 Source）；noto-sans-sc.txt"],
        ],
        [5.2, 5.4, 5.4],
        font_size=8.4,
        bold_first_col=True,
    )
    r.p(
        "十款字体均来自公开的开源发布（@expo-google-fonts 0.4.x 与 Google Fonts / LXGW 项目），站点只发布覆盖练习字的 WOFF2 子集，"
        "未改动字形设计；授权文本完整保留。字体来源链接列于版权弹窗和 THIRD_PARTY_NOTICES.md。"
    )
    r.h2("14.2 笔顺数据")
    r.p(
        "hanzi-writer-data 2.0.1（来源：https://github.com/chanind/hanzi-writer-data；上游：Make Me a Hanzi）提供了 40 个练习字的标准笔顺中线与轮廓，"
        "使用 Arphic Public License。站点只打包练习所需的 40 个 JSON 字，不发布完整数据集或上游字体。原文见 public/licenses/arphic-public-license.txt。"
    )
    r.h2("14.3 运行与构建依赖")
    r.table(
        ["组件", "版本", "授权", "阶段"],
        [
            ["React / React DOM", "19.3.1", "MIT", "运行时"],
            ["Workbox Window（vite-plugin-pwa 生成）", "7.4.1", "MIT", "运行时（离线）"],
            ["Vite / @vitejs/plugin-react / vite-plugin-pwa", "7.3.8 / 5.2.0 / 1.3.0", "MIT", "构建期"],
            ["TypeScript", "5.9.3", "Apache-2.0", "构建期 / 类型检查"],
            ["ESLint / @eslint/js / typescript-eslint / 插件", "9.39.4 / 9.39.5 / 8.77.0 / react-hooks 7.1.1 / react-refresh 0.4.26", "MIT", "开发期"],
            ["Vitest / Playwright Core", "4.1.12 / 1.66.1", "MIT / Apache-2.0", "测试 / 验收"],
            ["@expo-google-fonts/*", "0.4.x", "包代码 MIT；字体 OFL 1.1", "构建期（字体提取）"],
            ["fonttools / brotli / Pillow", "构建期安装", "MIT / MIT / HPND", "构建期（子集与图标）"],
            ["@types/react / @types/react-dom", "19.3.x", "MIT", "开发期类型"],
        ],
        [5.0, 4.6, 3.6, 2.8],
        font_size=8.3,
        bold_first_col=True,
    )
    r.p(
        "package-lock.json 与 node_modules 中保留了各依赖的完整许可；分发时请不要删除 public/licenses/、THIRD_PARTY_NOTICES.md 与 package-lock.json。"
    )
    r.h2("14.4 原创声明与使用边界")
    r.bullets(
        [
            "界面布局、配色、图标（内联 SVG）、纸张纹理（内联 SVG 噪点滤镜）、田字格、评分环、字风样张卡、页选字卡与所有交互反馈均由本项目原创实现，未使用第三方模板、UI 组件库或图表库。",
            "PWA 图标与 favicon 由本地 Noto Serif SC 的“见”字形渲染生成；字形版权归 Noto Serif SC 作者，遵循 OFL；图标图形设计为原创。",
            "文档与站点中嵌入的界面截图来自本项目页面渲染，仅用于说明与课程提交。",
            "没有使用方正、汉仪等未授权的商业字库；没有使用远程图片、图标 CDN 或在线字体。",
            "评分与字风匹配是启发式算法，不宣称为“AI 评分”或“专业书法鉴定”；站内与本文档均有说明。",
        ]
    )


def sec_ai(r: Report) -> None:
    r.h1("15. AI 使用说明")
    r.p(
        "本作品在开发过程中使用了 AI 编码助手。以下记录如实说明使用哪些 AI、AI 完成了什么、项目作者做了什么，以及人工核验与使用边界；"
        "完整版本见 docs/AI使用声明.md。"
    )
    r.table(
        ["项目", "内容"],
        [
            ["使用的 AI 工具", "DeepSeek Harness（deepseek-flash 编码助手），2026 年 12 月–2027 年 1 月，本机工作目录会话"],
            ["未使用的工具", "其他 AI 编码器、图像生成服务、云端大模型接口（本项目运行时也不调用任何 AI API）"],
            ["输入", "小组提供的《网页字帖练习与智能评分系统_设计文档.docx》与课程要求截图，指定网站名为“见字”"],
        ],
        [3.7, 12.3],
        font_size=8.8,
        bold_first_col=True,
    )
    r.h2("15.1 AI 完成的初版工作")
    r.bullets(
        [
            "需求梳理与方案调整：把原始设计拆成模块，调整布局、响应式、初始状态与 P0/P1 范围；补充 PWA、导出/导入、字库页与按剩余字选页的进度机制。",
            "工程与资源：搭建 React + TypeScript + Vite 工程、ESLint / Vitest 配置；编写字体子集、笔顺 JSON、PWA 图标生成脚本；将练习字扩充为四帖 40 字并核对字体与数据许可。",
            "书写与渲染：Canvas 高 DPI、Pointer Events、逐笔记录与时间、撤销/重写、描红/默写、范字查看与笔顺动画、页练习「字与框大小」与拖角联动缩放、测字页单张纸与可移动缩放的空白米字格、米字格大小控制与范字随格缩放、笔触粗细调节、确定与最终分析弹窗。",
            "评分与匹配：归一化、距离场、容差 IoU、笔画匹配、LCS、重心/大小/倾斜/抖动/回描、加权总分与建议；十字 × 十种字体比对、>50% 过滤与结果页。",
            "页面与数据：主页、页练习、测字、字库、足迹五个页面，选页面板、字形未完整确认与最终分析弹窗、Toast、IndexedDB/localStorage、每课进度与每字格位保存、自动保存、导出/导入、清空确认、响应式与可访问性处理。",
            "测试与文档：30 个单元测试、类型检查、Lint、构建、Playwright 验收（含选页流程、快速排版、笔顺异常、触摸与离线）；本设计与开发文档、README、AI 使用说明、部署说明、团队模板与汇报提纲的初稿。",
            "发布与交付：执行构建、自动化测试、线上部署与 PWA 离线检查，推送 GitHub，并整理源代码、资源、设计文档、优化记录和 AI 使用说明的交付文件夹。",
        ]
    )
    r.h2("15.2 项目作者（我）做了什么")
    r.p(
        "以下只记录本项目实际发生、可由讨论记录和交付物核验的工作；没有把 AI 完成的工作写成本人手写成果。"
        "如还有其他组员参与，请在团队信息中补充其真实分工；姓名、学号与贡献比例按实际情况填写。"
    )
    r.bullets(
        [
            "提供原始设计输入与基本约束：提供第一版《网页字帖练习与智能评分系统_设计文档.docx》和课程要求，确认「见字」名称与纯前端方向。",
            "产品方向与体验标准：确认单字/多字统一为页模式、按剩余字选页；以 iPad 既有视觉和手感为基准，只适配电脑端和手机端而不破坏 iPad 效果；对范字/字框、米字格大小、笔触粗细与异常提示做取舍。",
            "实际试写与问题反馈：在 iPad 上实际试写并反馈“iPad 看已经很好了，不要做任何改动，适配一下电脑端和手机端”；指出“未写完”的判断仍有误并追问判定依据，推动完成判定改为按字形、再修正骨架容差与墨迹长度比。",
            "多人试用与数据收集：让多人实际尝试使用，收集他们的反馈和数据，再据此讨论、决定下一步的改进方向，而不是只凭个人一次试写下结论。",
            "功能增补：要求增加「快速排版」，以及把笔画顺序同时作为异常判定和打分的条件之一。",
            "交付决定：要求推送到 GitHub，把源代码、相关资源、第一版/最新版设计文档和每一步优化记录整理到一个文件夹，并明确不要把作品包压缩文件放进该文件夹。",
            "人工验收与最终取舍：检查 AI 实现的页面、评分结果、完成判定、异常提示、文档与交付物，对不正确或不合适的结果提出修改，确认上线与交付范围。",
            "使用边界：本会话中的源代码实现、测试、部署命令与文档初稿由 AI 完成；本人负责需求、多人试用与数据收集、实际试写反馈、产品取舍、验收和交付决定，没有把 AI 生成的输出当作自动正确的最终结果。",
        ]
    )
    r.callout(
        "AI 生成内容可能存在错误或过度自信；评分、匹配与测试结果需要项目作者或小组在真实环境中复核。若课程对 AI 使用有比例、范围或标注方式的要求，以课程通知为准。"
        "AI 未直接引入未声明的第三方模板、字体、图片或代码库；所有第三方资源已在第 14 章列出。",
        lead="人工核验与责任 · ",
    )
    r.p(
        "声明人 / 日期：【项目作者签名，提交前填写】　　2027 年 1 月"
    )


def sec_team(r: Report) -> None:
    r.h1("16. 团队分工与贡献")
    r.p(
        "当前状态：待填写。请按实际贡献填写下表，并同步更新 docs/团队分工与贡献.md。AI 的参与情况已在第 15 章单独说明；"
        "不要把 AI 完成的初版实现写成组员工作。小组作品只需由组长提交，其他组员不需要重复提交。"
    )
    r.table(
        ["角色", "姓名 / 学号", "实际分工", "贡献比例"],
        [
            ["组长", "【待填】", "【待填：选题与需求确认、方案与评分/匹配规则把关、真实设备验收、现场汇报与最终提交】", "【待填】%"],
            ["组员", "【待填】", "【待填：交互/视觉评审、字体与许可核对、手机与浏览器测试、文档校对】", "【待填】%"],
            ["组员", "【待填】", "【待填】", "【待填】%"],
            ["合计", "—", "—", "100%"],
        ],
        [1.7, 3.2, 8.9, 2.2],
        font_size=8.7,
        bold_first_col=True,
    )
    r.p(
        "填写要求：贡献比例必须合计 100%；分工应以可核验的交付物为依据（代码、测试记录、文档、汇报）。"
        "如果最终为个人完成，请保留一行并将贡献比例写为 100%。"
    )
    r.p(
        "版本与提交：提交包版本 v1.0；提交日期【待填】；是否申请优秀作品现场汇报【是 / 否】。"
    )


def sec_limits(r: Report) -> None:
    r.h1("17. 已知限制与后续迭代")
    r.h2("17.1 已知限制")
    r.table(
        ["方面", "当前行为", "影响 / 说明"],
        [
            ["评分性质", "启发式规则打分，不是训练出来的模型", "不评估艺术性、笔锋、节奏与书写体验；阈值为设计推演与小规模校准"],
            ["范字与笔顺中线", "范字来自字体，笔画匹配/笔顺来自标准中线", "换字体后同一笔迹的分数会变化；个别笔画的参考位置略有差异"],
            ["字库与字集", "10 种字体、40 个练习字、10 个测字", "新增字体或汉字需要同时重新生成字体子集与笔顺数据"],
            ["输入精度", "鼠标/触屏/手写笔的坐标精度不同；统一容差", "手写笔最稳；鼠标较难写细；3 px 匹配容差可能让部分用户无 >50% 结果"],
            ["笔画顺序", "一对一贪心匹配 + LCS", "不识别草书连笔、合笔；顺序判断只针对标准笔画编号"],
            ["存储", "浏览器本机 IndexedDB / localStorage", "清理浏览器数据或系统回收会丢记录；需用户主动导出备份"],
            ["离线", "PWA 需要首次在线加载与 HTTPS", "纯 HTTP 站点仍能使用全部功能，但不能安装/离线"],
            ["多字页", "已有四帖 40 字的页模式与按剩余字选页；尚不支持整行排版与作品长图导出", "属于原设计的 M5 延伸；当前投入集中在页练习与字风匹配闭环"],
            ["最终分析", "“确定”弹窗展示最终分；足迹里仍保存逐笔即时评分与原始 Attempt", "同一稿的即时分与最终分析可能因字形完整度折算不同；最终分析尚未单独落库"],
            ["文字选择与右键菜单", "全页禁用文字选区、长按呼叫与上下文菜单（输入控件除外）", "这是为避免手掌误触、保持书写专注而做的取舍；若需要复制页面文字，需为指定区域额外放开选择"],
            ["页选择进度", "每页选中的字在结束后移出剩余（即使未写完整）；当前页的选字状态不跨刷新保存", "这是按本轮确认的规则；每课已排字保存在本机，可在完成页或选字面板重新开始本课"],
            ["每字格位", "同一课内每个字的位置与大小分别保存；跨课不共用", "换字帖后各字回到该课自己的格位；不进入 JSON 导出"],
            ["字与框联动", "「字与框大小」只缩放当前页已显示的字格，隐藏字格不动；档位是相对倍率，每页开始时回到 ×1.00", "未选中的字保留各自排版；测字页使用独立的「米字格大小」控制 match:cell，有范字时按格宽 94% 居中随格缩放"],
            ["笔触线宽", "线宽按屏幕 CSS 像素写入 widthCss（3–24px），不随字格/范字缩放；已有笔画保留写入时的宽度", "黑点、笔架色点与落笔线宽一致；改笔种/粗细只影响之后的新笔画；这是为纠正“预览比框内笔迹粗很多”的取舍"],
            ["测字桌面双栏", "仅在宽 ≥1280px 且主指针为鼠标/触控板（hover/pointer fine）时启用；触屏 iPad 与窄桌面保持原单栏，手机紧凑样式只作用于 ≤600px", "iPad 视觉保持不变；双栏是桌面布局的增强，不是可用性的必要条件"],
            ["无障碍", "画布本身依赖指针操作", "其余控件键盘可达；无法用键盘完成书写"],
            ["微信内置浏览器右滑", "微信 XWeb 的右滑返回是其自身手势；落笔期间已做临时历史保护并留安全边距", "从屏幕最边缘滑出的手势仍可能被微信优先识别；建议在系统浏览器打开或添加到桌面"],
        ],
        [2.6, 5.6, 7.8],
        font_size=8.2,
        bold_first_col=True,
    )
    r.h2("17.2 后续迭代路线")
    r.table(
        ["阶段", "内容", "目标"],
        [
            ["近期", "继续补充更多练习字与字帖分组；支持整行排版与成绩长图导出；把最终分析单独落库", "把页练习闭环扩展到整行与成绩留存"],
            ["近期", "用真实手写样本做评分与匹配阈值校准；记录不同设备的分位数", "提高评分的可信度与稳定性"],
            ["中期", "继续筛选 OFL 字体的隶、瘦金等风格；保持十款左右的区分度", "丰富字风光谱而不让候选拥挤"],
            ["中期", "把 100 组比对移到 Web Worker，评估更高字集下的性能", "扩展后仍保持交互流畅"],
            ["长期", "课堂/教师使用模式（仍纯前端，例如本地导出学生字帖或离线包）", "在教育场景中保持隐私的同时形成教学闭环"],
        ],
        [1.6, 9.0, 5.4],
        font_size=8.6,
        bold_first_col=True,
    )
    r.h2("17.3 风险与应对")
    r.table(
        ["风险", "应对"],
        [
            ["用户误把分数/匹配度当作书法水平的定论", "站内反复标注“只评规范”“匹配度只代表笔形相近”；结果页并列展示结构分"],
            ["字体许可使用不当", "全部使用 OFL/Arphic 并在站内、README、NOTICE、许可证目录多处保留原文"],
            ["用户数据丢失", "本地自动保存 + JSON 导出/导入；清空操作二次确认；首次帮助说明本机存储"],
            ["匹配结果全低于 50%", "提供专门的“还在成形”结果页与重新测字入口；不强行推荐"],
            ["扩展字集时字体缺字", "build_assets.py 在子集化前检查全部必需字形；缺失会直接报错，避免上线豆腐块"],
        ],
        [5.4, 10.6],
        font_size=8.7,
        bold_first_col=True,
    )


def sec_conclusion(r: Report) -> None:
    r.h1("18. 结论")
    r.p(
        "见字把原始设计中的“选笔—描红/默写—评分—测字—匹配—切换范字”做成了一条可实际操作的纯前端闭环，并把单字与多字统一为按页推进的页练习。"
        "作品在视觉上建立了“纸、墨、朱、印”的统一语言；在工程上把笔迹、渲染、评分、匹配与本地存储拆成清晰的层次；"
        "在体验上补足了按剩余字选页、每课进度、每字格位、字库版权页、响应式与离线能力。"
    )
    r.p(
        "从课程验收的角度，核心功能与合规清单均已落地：鼠标与触摸书写、五支等宽笔、六维评分、可操作建议、十字测字、"
        "严格 >50% 的字风推荐、范字切换、本地数据与离线 PWA 都有可复现的实现与验收记录；第三方字体、笔顺数据、开源库与 AI 使用情况"
        "均已显式披露。文档、构建产物与部署配置已齐备，仅剩团队信息的实际填写与服务器/域名挂载。"
    )
    r.p(
        "作品仍有明确的改进空间：评分是启发式的，需要更多真实手写数据校准；测字容差对鼠标输入偏严；练习字集与字体风格仍有扩展余地。"
        "这些限制并不妨碍它作为一件“以规范练习和正向推荐为目标的纯前端教育作品”的完整性。"
    )


def appendix(r: Report) -> None:
    r.h1("附录 A 交付文件清单")
    r.table(
        ["路径", "内容", "是否随提交包提交"],
        [
            ["src/", "React 页面、组件、算法、样式、字体子集与笔顺 JSON", "是"],
            ["public/licenses/", "字体与笔顺数据的完整授权文本", "是"],
            ["public/icons/、favicon*", "PWA 与站点图标", "是"],
            ["dist/", "可直接部署的构建产物（含 Service Worker）", "是（推荐）"],
            ["docs/", "本 DOCX、问题与修改优化记录、AI 声明、部署说明、第三方清单、团队模板、汇报提纲、截图", "是"],
            ["deploy/nginx.conf", "Nginx 静态托管配置", "是"],
            ["Dockerfile、.dockerignore", "静态镜像构建文件", "是"],
            ["scripts/", "字体子集、笔顺数据、图标与文档生成脚本", "是（不含 .tooling 数据源）"],
            ["package.json、package-lock.json、vite.config.ts、tsconfig.json、eslint.config.js", "工程与质量配置", "是"],
            ["node_modules/、.tooling/、.npm-cache/、.qa/、*.log", "开发缓存与临时验收输出", "否"],
        ],
        [5.3, 7.9, 2.8],
        font_size=8.4,
    )
    r.p(
        "生成方式：本文件由 scripts/build_docs.py 生成，字体子集与笔顺数据由 scripts/build_assets.py 生成，PWA 图标由 scripts/build_icons.py 生成。"
        "界面截图位于 docs/assets/，由本地生产构建在 1440×900 与 390×844 视口下截取。"
    )


def build() -> None:
    report = Report()
    add_cover(report)
    add_front_matter(report)
    sec_overview(report)
    sec_features(report)
    sec_experience(report)
    sec_visual(report)
    sec_architecture(report)
    sec_data(report)
    sec_rendering(report)
    sec_scoring(report)
    sec_matching(report)
    sec_pages(report)
    sec_testing(report)
    sec_performance(report)
    sec_deployment(report)
    sec_third_party(report)
    sec_ai(report)
    sec_team(report)
    sec_limits(report)
    sec_conclusion(report)
    appendix(report)

    doc = report.doc
    doc.core_properties.title = "见字 · 网页字帖练习与字风测评系统 设计与开发文档"
    doc.core_properties.subject = "纯前端网页字帖、六维规范评分、字风匹配与离线 PWA"
    doc.core_properties.author = "见字项目组（提交前填写）"
    doc.core_properties.keywords = "见字; 网页字帖; Canvas; 评分; 字风匹配; IndexedDB; PWA; 课程设计"
    doc.core_properties.comments = "由 scripts/build_docs.py 生成；团队信息提交前填写。"

    settings = doc.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(f"written: {OUT}")
    print(f"paragraphs: {len(doc.paragraphs)}, tables: {len(doc.tables)}, images: {len(doc.inline_shapes)}")


if __name__ == "__main__":
    build()
