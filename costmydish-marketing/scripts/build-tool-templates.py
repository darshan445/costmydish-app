#!/usr/bin/env python3
"""Builds the Excel templates of the free tool pages into public/templates.

    pip install openpyxl
    python3 scripts/build-tool-templates.py            # all
    python3 scripts/build-tool-templates.py inventory  # one

Orange cells are for typing, white bordered cells are formulas. Only functions that work in Excel, Google Sheets
and LibreOffice are used. No macros, no personal data.
"""

import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parent.parent / 'public' / 'templates'
SITE = 'https://www.costmydish.com'

LINE = Side(style='thin', color='D0D5DD')
BOX = Border(left=LINE, right=LINE, top=LINE, bottom=LINE)
INPUT_FILL = PatternFill('solid', fgColor='FFF4E5')
HEAD_FILL = PatternFill('solid', fgColor='1F7A4D')
RESULT_FILL = PatternFill('solid', fgColor='EEF5F0')
MONEY, WHOLE, PERCENT, DATE, NUMBER = '#,##0.00', '0', '0%', 'yyyy-mm-dd', '0.##'
RED = Font(color='B42318', bold=True)


def title(ws, text, help_text, columns):
    ws['A1'] = text
    ws['A1'].font = Font(size=18, bold=True, color='1F7A4D')
    ws['A2'] = help_text
    ws['A2'].alignment = Alignment(wrap_text=True, vertical='top')
    ws['A2'].font = Font(color='475467')
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=columns)
    ws.row_dimensions[2].height = 48


def head(ws, row, labels):
    for index, label in enumerate(labels, 1):
        cell = ws.cell(row, index, label)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = HEAD_FILL
        cell.border = BOX
        cell.alignment = Alignment(wrap_text=True, vertical='center')
    ws.row_dimensions[row].height = 32


def put(ws, ref, value=None, fmt=None, typed=False, bold=False, wrap=False):
    cell = ws[ref]
    if value is not None:
        cell.value = value
    cell.border = BOX
    if typed:
        cell.fill = INPUT_FILL
    if fmt:
        cell.number_format = fmt
    if bold:
        cell.font = Font(bold=True)
    if wrap:
        cell.alignment = Alignment(wrap_text=True, vertical='top')
    return cell


def result(ws, label_ref, label, ref, formula, fmt):
    ws[label_ref] = label
    ws[label_ref].font = Font(bold=True)
    cell = put(ws, ref, formula, fmt, bold=True)
    cell.fill = RESULT_FILL


def widths(ws, values):
    for index, width in enumerate(values, 1):
        ws.column_dimensions[get_column_letter(index)].width = width


def page(ws, header_row=None, landscape=True):
    ws.page_setup.orientation = 'landscape' if landscape else 'portrait'
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = ws.page_margins.right = 0.4
    ws.page_margins.top = ws.page_margins.bottom = 0.5
    ws.sheet_view.showGridLines = False
    if header_row:
        ws.print_title_rows = f'{header_row}:{header_row}'
        ws.freeze_panes = f'A{header_row + 1}'


def dropdown(ws, cells, options):
    rule = DataValidation(type='list', formula1='"' + ','.join(options) + '"', allow_blank=True, showErrorMessage=False)
    ws.add_data_validation(rule)
    rule.add(cells)


def link(ws, ref, text, path, template):
    ws[ref] = text
    ws[ref].hyperlink = f'{SITE}{path}?utm_source=template&utm_medium=xlsx&utm_campaign={template}'
    ws[ref].font = Font(color='1F7A4D', underline='single')


# ---------------------------------------------------------------- restaurant inventory

COUNT_HEAD = ['Storage area', 'Item', 'Unit you count in', 'Cost per unit', 'Par level', 'On hand', 'Stock value', 'To order', 'Order cost', 'Supplier']
FIRST, LAST = 8, 207  # 200 items

RESTAURANT_ITEMS = [
    ('Walk-in', 'Chicken breast', 'lb', 3.2, 40, 14), ('Walk-in', 'Ground beef', 'lb', 5.1, 30, 12), ('Walk-in', 'Mozzarella', 'lb', 3.9, 20, 9),
    ('Walk-in', 'Lettuce', 'case', 28, 3, 1), ('Walk-in', 'Tomatoes', 'case', 26, 3, 2), ('Freezer', 'French fries', 'case', 34, 6, 2.5),
    ('Dry store', 'Rice', '50 lb bag', 31, 2, 1), ('Dry store', 'Canned tomatoes', 'case', 33, 4, 4), ('Dry store', 'Fryer oil', '35 lb jug', 38, 4, 1),
    ('Bar', 'House red wine', 'bottle', 8, 24, 11),
]
BAKERY_ITEMS = [
    ('Dry store', 'Bread flour', '50 lb bag', 24, 6, 2), ('Dry store', 'All-purpose flour', '50 lb bag', 22, 4, 1.5), ('Dry store', 'Granulated sugar', '50 lb bag', 38, 3, 1),
    ('Dry store', 'Brown sugar', '25 lb bag', 24, 2, 0.5), ('Dry store', 'Cocoa powder', 'lb', 7.5, 10, 4), ('Dry store', 'Instant yeast', '1 lb pack', 6, 6, 5),
    ('Fridge', 'Butter', 'lb', 4.1, 72, 30), ('Fridge', 'Eggs', '15 dozen case', 48, 3, 1), ('Fridge', 'Heavy cream', 'quart', 5.2, 12, 8),
    ('Packaging', 'Cake boxes 10 in', 'pack of 25', 19, 4, 1),
]


def count_sheet(ws, heading, items):
    title(ws, heading, 'Type in the orange cells. Count what is on the shelf, enter it under On hand, and the value and order quantity work themselves out. '
          'The first rows are examples with made-up prices: type over them. Rows below par turn red.', 10)
    result(ws, 'A4', 'Total stock value', 'B4', f'=SUM(G{FIRST}:G{LAST})', MONEY)
    result(ws, 'C4', 'Items to order', 'E4', f'=COUNTIF(H{FIRST}:H{LAST},">0")', WHOLE)
    result(ws, 'G4', 'Cost of the order', 'I4', f'=SUM(I{FIRST}:I{LAST})', MONEY)
    ws['A5'] = 'Count date'
    ws['A5'].font = Font(bold=True)
    put(ws, 'B5', fmt=DATE, typed=True)
    ws['C5'] = 'Counted by'
    ws['C5'].font = Font(bold=True)
    put(ws, 'E5', typed=True)
    head(ws, FIRST - 1, COUNT_HEAD)
    for row in range(FIRST, LAST + 1):
        item = items[row - FIRST] if row - FIRST < len(items) else (None,) * 6
        for col, value, fmt in zip('ABCDEF', item, (None, None, None, MONEY, NUMBER, NUMBER)):
            put(ws, f'{col}{row}', value, fmt, typed=True)
        put(ws, f'G{row}', f'=IF(OR(B{row}="",F{row}=""),"",N(D{row})*F{row})', MONEY)
        put(ws, f'H{row}', f'=IF(OR(B{row}="",E{row}="",F{row}=""),"",ROUNDUP(MAX(0,E{row}-F{row}),0))', WHOLE)
        put(ws, f'I{row}', f'=IF(H{row}="","",H{row}*N(D{row}))', MONEY)
        put(ws, f'J{row}', typed=True)
    ws.conditional_formatting.add(f'H{FIRST}:H{LAST}', FormulaRule(formula=[f'AND(ISNUMBER(H{FIRST}),H{FIRST}>0)'], font=RED))
    ws.auto_filter.ref = f'A{FIRST - 1}:J{LAST}'
    widths(ws, [18, 26, 17, 13, 10, 10, 13, 10, 12, 20])
    page(ws, FIRST - 1)


def inventory_book(kind, items, prep_examples, par_examples):
    """kind: 'Restaurant' or 'Bakery'. The same sheets with items that fit."""
    book = Workbook()
    start = book.active
    start.title = 'Start here'
    title(start, f'{kind} inventory template', 'A free workbook for counting stock, setting par levels, ordering, logging waste and planning prep. Orange cells are for typing.', 2)
    rows = [
        ('Count sheet', 'List every item once, in the order it sits on the shelf. Count at the same time each week.'),
        ('Order sheet', 'Fills itself from the Count sheet. Filter by supplier, then send or print it.'),
        ('Par levels', 'Work out how much to keep, from weekly use, deliveries and a safety margin.'),
        ('Waste log', 'Write down what was thrown away, why and what it cost.'),
        ('Prep list', 'What to prepare today: par less what is already prepped.'),
    ]
    head(start, 4, ['Sheet', 'What it is for'])
    for index, (name, about) in enumerate(rows, 5):
        put(start, f'A{index}', name, bold=True)
        put(start, f'B{index}', about, wrap=True)
        start[f'A{index}'].hyperlink = f"#'{name}'!A1"
    link(start, 'A11', 'Work out what each recipe costs, free online', '/recipe-cost-calculator', f'{kind.lower()}-inventory')
    widths(start, [26, 90])
    page(start)

    count_sheet(book.create_sheet('Count sheet'), f'{kind} inventory count sheet', items)

    order = book.create_sheet('Order sheet')
    title(order, f'{kind} order sheet', 'Filled from the Count sheet. Use the filter on Supplier for one order, and filter Order quantity to hide zeros. Tick Received when it arrives.', 7)
    head(order, 4, ['Supplier', 'Item', 'Unit', 'Order quantity', 'Expected cost', 'Received', 'Notes'])
    for offset in range(LAST - FIRST + 1):
        row, source = 5 + offset, FIRST + offset
        for col, from_col, fmt in (('A', 'J', None), ('B', 'B', None), ('C', 'C', None), ('D', 'H', WHOLE), ('E', 'I', MONEY)):
            put(order, f'{col}{row}', f"=IF('Count sheet'!{from_col}{source}=\"\",\"\",'Count sheet'!{from_col}{source})", fmt)
        put(order, f'F{row}', typed=True)
        put(order, f'G{row}', typed=True)
    order.auto_filter.ref = f'A4:G{4 + LAST - FIRST + 1}'
    widths(order, [22, 28, 17, 14, 14, 12, 28])
    page(order, 4)

    par = book.create_sheet('Par levels')
    title(par, 'Par level calculator', 'Par level = (weekly use + safety stock) ÷ deliveries per week, rounded up. Copy the result to Par level on the Count sheet.', 6)
    head(par, 4, ['Item', 'Unit', 'Used per week', 'Safety stock %', 'Deliveries per week', 'Par level'])
    for row in range(5, 105):
        values = par_examples[row - 5] if row - 5 < len(par_examples) else (None,) * 5
        for col, value, fmt in zip('ABCDE', values, (None, None, NUMBER, PERCENT, NUMBER)):
            put(par, f'{col}{row}', value, fmt, typed=True)
        put(par, f'F{row}', f'=IF(OR(N(C{row})<=0,N(E{row})<=0),"",ROUNDUP(ROUND(C{row}*(1+N(D{row}))/E{row},6),0))', WHOLE)
    widths(par, [28, 16, 15, 15, 19, 12])
    page(par, 4)

    waste = book.create_sheet('Waste log')
    title(waste, f'{kind} waste log', 'One line each time food is thrown away. The totals by reason show what to fix first.', 8)
    reasons = ['Spoiled', 'Over-prepped', 'Cooking mistake', 'Returned plate', 'Dropped or spilled', 'Other']
    head(waste, 4, ['Date', 'Item', 'Quantity', 'Unit', 'Cost per unit', 'Cost', 'Reason', 'Logged by'])
    for row in range(5, 305):
        for col, fmt in zip('ABCDEGH', (DATE, None, NUMBER, None, MONEY, None, None)):
            put(waste, f'{col}{row}', fmt=fmt, typed=True)
        put(waste, f'F{row}', f'=IF(OR(C{row}="",E{row}=""),"",C{row}*E{row})', MONEY)
    dropdown(waste, 'G5:G304', reasons)
    for col, label in (('J', 'Reason'), ('K', 'Cost')):
        put(waste, f'{col}4', label, bold=True).fill = RESULT_FILL
    for index, reason in enumerate(reasons, 5):
        put(waste, f'J{index}', reason)
        put(waste, f'K{index}', f'=SUMIF($G$5:$G$304,J{index},$F$5:$F$304)', MONEY)
    put(waste, 'J11', 'Total', bold=True)
    put(waste, 'K11', '=SUM(F5:F304)', MONEY, bold=True)
    widths(waste, [13, 26, 11, 11, 13, 12, 20, 14, 3, 20, 12])
    page(waste, 4)

    prep = book.create_sheet('Prep list')
    title(prep, 'Daily prep list', 'Prep par is how much you want ready for service. Enter what is already prepped and the list shows what is left to make.', 8)
    head(prep, 4, ['Prep item', 'Unit', 'Prep par', 'Ready now', 'To prep', 'Use by', 'Who', 'Done'])
    for row in range(5, 65):
        values = prep_examples[row - 5] if row - 5 < len(prep_examples) else (None,) * 4
        for col, value, fmt in zip('ABCD', values, (None, None, NUMBER, NUMBER)):
            put(prep, f'{col}{row}', value, fmt, typed=True)
        put(prep, f'E{row}', f'=IF(OR(A{row}="",C{row}=""),"",MAX(0,C{row}-N(D{row})))', NUMBER)
        put(prep, f'F{row}', fmt=DATE, typed=True)
        put(prep, f'G{row}', typed=True)
        put(prep, f'H{row}', typed=True)
    widths(prep, [30, 12, 11, 11, 11, 13, 14, 9])
    page(prep, 4, landscape=False)

    book.save(OUT / f'{kind.lower()}-inventory-template.xlsx')


def inventory():
    inventory_book('Restaurant', RESTAURANT_ITEMS,
                   [('Diced onions', 'quart', 6, 2), ('House dressing', 'quart', 4, 1), ('Portioned chicken 6 oz', 'each', 60, 24)],
                   [('Chicken breast', 'lb', 64, 0.25, 2), ('Lettuce', 'case', 5, 0.2, 2), ('Fryer oil', '35 lb jug', 3, 0.25, 1)])
    inventory_book('Bakery', BAKERY_ITEMS,
                   [('Cookie dough', 'tray', 6, 2), ('Buttercream', 'quart', 8, 3), ('Pie shells', 'each', 24, 10)],
                   [('Butter', 'lb', 115, 0.25, 2), ('Eggs', '15 dozen case', 4, 0.2, 2), ('Bread flour', '50 lb bag', 5, 0.2, 1)])


BUILDERS = {'inventory': inventory}

if __name__ == '__main__':
    for name in sys.argv[1:] or BUILDERS:
        BUILDERS[name]()
        print('built', name)
