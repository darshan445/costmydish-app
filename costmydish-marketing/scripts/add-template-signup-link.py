#!/usr/bin/env python3
"""Adds the "Make this automatic" sign-up link to row 3 of the recipe costing template.

The template (public/templates/recipe-costing-template.xlsx) is a plain .xlsx with formulas and
unit dropdowns. This script edits its XML in place instead of rebuilding it, so every formula,
dropdown, merge and style stays exactly as it was. Standard library only.

    python3 scripts/add-template-signup-link.py            # updates the file in public/templates
    python3 scripts/add-template-signup-link.py in.xlsx out.xlsx

Running it twice is safe: a workbook that already has the link is written back unchanged.
"""

import re
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

DEFAULT = Path(__file__).resolve().parent.parent / 'public' / 'templates' / 'recipe-costing-template.xlsx'
SHEETS = ['xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']  # "Example - cookies" and "Your recipe"
ROW = 3
URL = 'https://costmydish.com/signup?from=template&utm_source=template&utm_medium=xlsx'
TEXT = (
    'Make this automatic: costmydish.com/signup?from=template  —  '
    'a free account saves your recipes online and updates every dish when an ingredient price changes.'
)
MARKER = 'signup?from=template'
REL_ID = 'rIdSignupLink'
HYPERLINK_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink'


def add_style(styles):
    """Appends a link font (bold, underlined, brand green) and a wrapped cell style; returns the style index."""
    fonts = re.search(r'<fonts count="(\d+)">', styles)
    font_id = int(fonts.group(1))
    link_font = '<font><b val="1"/><u val="single"/><color rgb="002D6A4F"/><sz val="11"/></font>'
    styles = styles.replace(fonts.group(0), f'<fonts count="{font_id + 1}">', 1)
    styles = styles.replace('</fonts>', f'{link_font}</fonts>', 1)

    xfs = re.search(r'<cellXfs count="(\d+)">', styles)
    style_id = int(xfs.group(1))
    # fillId 3 is the light green used by the result cells
    xf = (
        f'<xf numFmtId="0" fontId="{font_id}" fillId="3" borderId="0" applyFont="1" applyFill="1" '
        'applyAlignment="1" xfId="0"><alignment vertical="center" wrapText="1"/></xf>'
    )
    styles = styles.replace(xfs.group(0), f'<cellXfs count="{style_id + 1}">', 1)
    styles = styles.replace('</cellXfs>', f'{xf}</cellXfs>', 1)
    return styles, style_id


def add_link_row(sheet, style_id):
    if f'<row r="{ROW}"' in sheet:
        raise SystemExit(f'Row {ROW} is not empty in this sheet; pick another row before running.')
    cell = f'<c r="A{ROW}" s="{style_id}" t="inlineStr"><is><t xml:space="preserve">{escape(TEXT)}</t></is></c>'
    row = f'<row r="{ROW}" ht="36" customHeight="1">{cell}</row>'
    after = re.search(rf'<row r="{ROW - 1}"[^>]*>.*?</row>', sheet, flags=re.S)
    sheet = sheet[: after.end()] + row + sheet[after.end():]

    merges = re.search(r'<mergeCells count="(\d+)">', sheet)
    sheet = sheet.replace(merges.group(0), f'<mergeCells count="{int(merges.group(1)) + 1}">', 1)
    sheet = sheet.replace('</mergeCells>', f'<mergeCell ref="A{ROW}:I{ROW}"/></mergeCells>', 1)

    if 'xmlns:r=' not in sheet[:300]:
        sheet = sheet.replace(
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
            1,
        )
    # Schema order: ... dataValidations, hyperlinks, printOptions, pageMargins ...
    link = f'<hyperlinks><hyperlink ref="A{ROW}" r:id="{REL_ID}" tooltip="Create a free CostMyDish account"/></hyperlinks>'
    sheet = sheet.replace('<pageMargins', f'{link}<pageMargins', 1)
    return sheet


def sheet_rels():
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f'<Relationship Id="{REL_ID}" Type="{HYPERLINK_TYPE}" Target="{escape(URL)}" TargetMode="External"/>'
        '</Relationships>'
    )


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    target = Path(sys.argv[2]) if len(sys.argv) > 2 else source

    with zipfile.ZipFile(source) as archive:
        parts = {info.filename: archive.read(info.filename) for info in archive.infolist()}
        order = [info.filename for info in archive.infolist()]

    if MARKER in parts[SHEETS[0]].decode('utf-8'):
        print(f'{source.name} already has the sign-up link; nothing to do.')
        if target != source:
            target.write_bytes(source.read_bytes())
        return

    styles, style_id = add_style(parts['xl/styles.xml'].decode('utf-8'))
    parts['xl/styles.xml'] = styles.encode('utf-8')
    for name in SHEETS:
        parts[name] = add_link_row(parts[name].decode('utf-8'), style_id).encode('utf-8')
        rels = name.replace('worksheets/', 'worksheets/_rels/') + '.rels'
        if rels in parts:
            raise SystemExit(f'{rels} already exists; merge the hyperlink relationship by hand.')
        parts[rels] = sheet_rels().encode('utf-8')
        order.append(rels)

    tmp = target.with_suffix('.tmp.xlsx')
    with zipfile.ZipFile(tmp, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
        for name in order:
            archive.writestr(name, parts[name])
    tmp.replace(target)
    print(f'Added the sign-up link to row {ROW} of {len(SHEETS)} sheets in {target}')


if __name__ == '__main__':
    main()
