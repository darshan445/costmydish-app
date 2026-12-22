#!/usr/bin/env python3
"""Adds the "Menu costing" sheet to the recipe costing template: dish, food cost, price, food cost %, profit.

Like add-template-signup-link.py it edits the .xlsx XML in place, so the recipe sheets, their formulas,
dropdowns and styles stay exactly as they were. Standard library only.

    python3 scripts/add-template-menu-sheet.py            # updates the file in public/templates
    python3 scripts/add-template-menu-sheet.py in.xlsx out.xlsx

Running it twice is safe: a workbook that already has the sheet is left unchanged.
"""

import re
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

DEFAULT = Path(__file__).resolve().parent.parent / 'public' / 'templates' / 'recipe-costing-template.xlsx'
SHEET_NAME = 'Menu costing'
PART = 'xl/worksheets/sheet4.xml'
FIRST, LAST = 9, 58  # 50 dishes
WORKSHEET_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet'

# Cell styles already in the workbook (xl/styles.xml, cellXfs)
TITLE, HELP, BOLD, INPUT, RESULT, INPUT_PERCENT, RESULT_PERCENT, INPUT_MONEY, HEADER, MONEY = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

# Example rows. The first food cost is read from the cookie recipe sheet, to show how linking works.
EXAMPLES = [
    ('Chocolate chip cookie (linked to the example sheet)', "='Example - cookies'!H5", 1),
    ('Tomato soup', 1.2, 6),
    ('Chicken and rice bowl', 3.4, 11),
    ('Steak plate', 7.8, 22),
]
HEAD = ['Dish', 'Food cost', 'Menu price', 'Food cost %', 'Profit', 'Price at target']


def text(ref, style, value):
    return f'<c r="{ref}" s="{style}" t="inlineStr"><is><t xml:space="preserve">{escape(value)}</t></is></c>'


def number(ref, style, value):
    return f'<c r="{ref}" s="{style}"><v>{value}</v></c>'


def formula(ref, style, value):
    return f'<c r="{ref}" s="{style}"><f>{escape(value)}</f></c>'


def sheet_xml():
    rows = [
        (1, '', text('A1', TITLE, 'Menu costing sheet')),
        (2, ' ht="48" customHeight="1"', text(
            'A2', HELP_WRAP, 'Fill in the orange cells: one line per dish. Food cost %, profit and the price at your target work themselves out. '
            'To pull in a cost from a recipe sheet, type = in Food cost and click that sheet’s “Cost per portion” cell.')),
        (4, '', text('A4', BOLD, 'Target food cost %') + number('B4', INPUT_PERCENT, 0.3)),
        (5, '', text('A5', BOLD, 'Dishes costed') + formula('B5', WHOLE, f'COUNT(D{FIRST}:D{LAST})')),
        (6, '', text('A6', BOLD, 'Dishes over target') + formula('B6', WHOLE, f'COUNTIF(D{FIRST}:D{LAST},">"&B4)')),
        (8, '', ''.join(text(f'{col}8', HEADER, label) for col, label in zip('ABCDEF', HEAD))),
    ]
    for index in range(FIRST, LAST + 1):
        example = EXAMPLES[index - FIRST] if index - FIRST < len(EXAMPLES) else None
        if example:
            name, cost, price = example
            typed = text(f'A{index}', INPUT, name)
            typed += formula(f'B{index}', INPUT_MONEY, cost[1:]) if isinstance(cost, str) else number(f'B{index}', INPUT_MONEY, cost)
            typed += number(f'C{index}', INPUT_MONEY, price)
        else:
            typed = f'<c r="A{index}" s="{INPUT}"/><c r="B{index}" s="{INPUT_MONEY}"/><c r="C{index}" s="{INPUT_MONEY}"/>'
        both = f'AND(N(B{index})>0,N(C{index})>0)'
        cells = (
            typed
            + formula(f'D{index}', RESULT_PERCENT, f'IF({both},B{index}/C{index},"")')
            + formula(f'E{index}', MONEY, f'IF({both},C{index}-B{index},"")')
            + formula(f'F{index}', MONEY, f'IF(AND(N(B{index})>0,N($B$4)>0),ROUNDUP(B{index}/$B$4,2),"")')
        )
        rows.append((index, '', cells))
    data = ''.join(f'<row r="{r}"{attrs}>{cells}</row>' for r, attrs, cells in rows)
    widths = [48, 13, 13, 13, 13, 16]
    cols = ''.join(f'<col min="{i}" max="{i}" width="{w}" customWidth="1"/>' for i, w in enumerate(widths, 1))
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<dimension ref="A1:F{LAST}"/>'
        '<sheetViews><sheetView workbookViewId="0"><pane ySplit="8" topLeftCell="A9" activePane="bottomLeft" state="frozen"/>'
        '<selection pane="bottomLeft" activeCell="A9" sqref="A9"/></sheetView></sheetViews>'
        f'<sheetFormatPr defaultRowHeight="15"/><cols>{cols}</cols><sheetData>{data}</sheetData>'
        '<mergeCells count="1"><mergeCell ref="A2:F2"/></mergeCells>'
        f'<conditionalFormatting sqref="D{FIRST}:D{LAST}"><cfRule type="expression" dxfId="0" priority="1">'
        f'<formula>AND(ISNUMBER(D{FIRST}),D{FIRST}&gt;$B$4)</formula></cfRule></conditionalFormatting>'
        '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/></worksheet>'
    )


def add_styles(styles):
    """Appends a wrapped help style, a whole-number result style and the red "over target" highlight."""
    global HELP_WRAP, WHOLE
    count = int(re.search(r'<cellXfs count="(\d+)">', styles).group(1))
    HELP_WRAP, WHOLE = count, count + 1
    added = (
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1" applyAlignment="1" xfId="0"><alignment vertical="top" wrapText="1"/></xf>'
        '<xf numFmtId="1" fontId="3" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" xfId="0"/>'
    )
    styles = styles.replace(f'<cellXfs count="{count}">', f'<cellXfs count="{count + 2}">', 1).replace('</cellXfs>', f'{added}</cellXfs>', 1)
    if '<dxfs' in styles:
        raise SystemExit('The workbook already has conditional formats; add the highlight by hand.')
    dxfs = '<dxfs count="1"><dxf><font><b val="1"/><color rgb="00B42318"/></font></dxf></dxfs>'
    return styles.replace('<tableStyles', f'{dxfs}<tableStyles', 1)


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    target = Path(sys.argv[2]) if len(sys.argv) > 2 else source

    with zipfile.ZipFile(source) as archive:
        order = [info.filename for info in archive.infolist()]
        parts = {name: archive.read(name) for name in order}

    workbook = parts['xl/workbook.xml'].decode('utf-8')
    if f'name="{SHEET_NAME}"' in workbook:
        print(f'{source.name} already has the "{SHEET_NAME}" sheet; nothing to do.')
        if target != source:
            target.write_bytes(source.read_bytes())
        return
    if PART in parts:
        raise SystemExit(f'{PART} already exists; pick another part name.')

    # The new tab goes before "Units", after the recipe sheets
    units = re.search(r'<sheet [^>]*name="Units"[^>]*/>', workbook).group(0)
    tab = (
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
        f'name="{SHEET_NAME}" sheetId="4" state="visible" r:id="rIdMenuSheet"/>'
    )
    parts['xl/workbook.xml'] = workbook.replace(units, tab + units, 1).encode('utf-8')

    rels = parts['xl/_rels/workbook.xml.rels'].decode('utf-8')
    rel = f'<Relationship Type="{WORKSHEET_TYPE}" Target="/{PART}" Id="rIdMenuSheet"/>'
    parts['xl/_rels/workbook.xml.rels'] = rels.replace('</Relationships>', f'{rel}</Relationships>', 1).encode('utf-8')

    types = parts['[Content_Types].xml'].decode('utf-8')
    override = f'<Override PartName="/{PART}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    parts['[Content_Types].xml'] = types.replace('</Types>', f'{override}</Types>', 1).encode('utf-8')

    parts['xl/styles.xml'] = add_styles(parts['xl/styles.xml'].decode('utf-8')).encode('utf-8')
    parts[PART] = sheet_xml().encode('utf-8')
    order.append(PART)

    tmp = target.with_suffix('.tmp.xlsx')
    with zipfile.ZipFile(tmp, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
        for name in order:
            archive.writestr(name, parts[name])
    tmp.replace(target)
    print(f'Added the "{SHEET_NAME}" sheet to {target}')


if __name__ == '__main__':
    main()
