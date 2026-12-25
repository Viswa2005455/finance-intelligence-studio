"""Tabular extraction for Excel and CSV/TSV with cell-level source references."""

from __future__ import annotations

import csv
import datetime as dt
import io
import re
from collections import Counter
from typing import Any

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from .formula_eval import FormulaError, Unsupported, WorkbookEvaluator
from .taccount import find_layout

MAX_ROWS = 5000
MAX_COLS = 200
PREVIEW_ROWS = 60

_NUM_RE = re.compile(r"^\(?-?[\d,]*\.?\d+\)?$")
_CURRENCY = re.compile(r"[₹$€£¥]|\b(?:INR|USD|EUR|GBP|JPY|Rs\.?)\b", re.I)


def parse_number(value: Any) -> tuple[float | None, bool]:
    """Return (number, parsed_from_text). Non-numeric -> (None, False).

    Accepts "1,234.5", "(1,234)" (negative), "-12", "₹ 1,000", "12%" (returned as 12, not 0.12).
    Ambiguous European formats such as "1.234,56" are not guessed.
    """
    if isinstance(value, bool) or value is None:
        return None, False
    if isinstance(value, (int, float)):
        return float(value), False
    if not isinstance(value, str):
        return None, False
    s = _CURRENCY.sub("", value).strip().replace(" ", "").rstrip("%")
    if not s or "," in s and "." in s and s.rfind(",") > s.rfind("."):
        return None, False
    if not _NUM_RE.match(s):
        return None, False
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()").replace(",", "")
    try:
        v = float(s)
    except ValueError:
        return None, False
    return (-abs(v) if neg else v), True  # "(-5)" is minus five, not a double negative


def _jsonable(v: Any) -> Any:
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()
    if isinstance(v, dt.time):
        return v.isoformat()
    if isinstance(v, float) and (v != v or v in (float("inf"), float("-inf"))):
        return None
    if isinstance(v, (int, float, str)) or v is None:
        return v
    return str(v)


def _is_blank(v: Any) -> bool:
    return v is None or (isinstance(v, str) and not v.strip())


_YEAR_MIN, _YEAR_MAX = 1990, 2100


def _year_header(cells: list[Any]) -> bool:
    """A label followed by two or more calendar years in one direction: ["Item", 2024, 2025]. Text files give
    years as strings, so both numbers and numeric text count. Ordinary figures are never mistaken for years,
    because every value after the label must be a whole year between 1990 and 2100."""
    if len(cells) < 3 or not (isinstance(cells[0], str) and parse_number(cells[0])[0] is None):
        return False
    years = []
    for c in cells[1:]:
        v, _ = parse_number(c)
        if v is None or not float(v).is_integer() or not _YEAR_MIN <= int(v) <= _YEAR_MAX:
            return False
        years.append(int(v))
    return all(b > a for a, b in zip(years, years[1:])) or all(b < a for a, b in zip(years, years[1:]))


def _header_row(grid: list[list[Any]]) -> int | None:
    """Index of the first row that looks like a header (>=2 non-empty cells, mostly text, or a label plus years)."""
    for i, row in enumerate(grid[:25]):
        cells = [c for c in row if not _is_blank(c)]
        if len(cells) >= 2 and sum(isinstance(c, str) and parse_number(c)[0] is None for c in cells) / len(cells) >= 0.6:
            return i
        if _year_header(cells):
            return i
    return None


def _timeline(row: list[Any]) -> tuple[str, dict[int, str]] | None:
    """A row of period markers instead of text headers: consecutive integers (a model's year index such as -2 ... 5),
    calendar years, or dates. Returns (kind, {column: label}) or None. Every number in the row must belong to the sequence,
    so an ordinary row of figures is never mistaken for one."""
    numbers = [(c, v) for c, v in enumerate(row) if isinstance(v, (int, float)) and not isinstance(v, bool)]
    if len(numbers) >= 4 and all(float(v).is_integer() for _, v in numbers):
        vals = [int(v) for _, v in numbers]
        if all(_YEAR_MIN <= v <= _YEAR_MAX for v in vals) and all(b > a for a, b in zip(vals, vals[1:])):
            return "year", {c: str(int(v)) for c, v in numbers}
        if all(b - a == 1 for a, b in zip(vals, vals[1:])):
            return "index", {c: f"Year {int(v)}" for c, v in numbers}
    dates = [(c, v) for c, v in enumerate(row) if isinstance(v, (dt.date, dt.datetime))]
    if len(dates) >= 3 and not numbers:
        return "date", {c: v.strftime("%b %Y") for c, v in dates}
    return None


_BLOCK_TYPES = [
    ("income", re.compile(r"income statement|statement of (income|operations|comprehensive income)|profit (and|&|or) loss|p&l", re.I)),
    ("balance", re.compile(r"balance sheet|financial position", re.I)),
    ("cashflow", re.compile(r"cash ?flow", re.I)),
]


def _block_type(title: str) -> str | None:
    return next((t for t, rx in _BLOCK_TYPES if rx.search(title)), None)


def split_blocks(grid: list[list[Any]]) -> list[dict]:
    """Statements stacked on one sheet, each under a title with its own timeline row (a common model layout).

    A block runs from its title row to the next block's title. A sheet with a single timeline row is not split."""
    marks = [(r, tl) for r, row in enumerate(grid[:MAX_ROWS]) if (tl := _timeline(row))]
    if len(marks) < 2:
        return []
    blocks: list[dict] = []
    for i, (r, tl) in enumerate(marks):
        lo = marks[i - 1][0] + 1 if i else 0
        start, title = r, None
        for k in range(r - 1, max(lo - 1, r - 5), -1):
            cells = [v for v in grid[k] if not _is_blank(v)]
            if len(cells) == 1 and isinstance(cells[0], str):
                start, title = k, re.sub(r"\s+", " ", cells[0]).strip()
                break
        if title is None:
            continue  # a row of figures that happens to count 1, 2, 3, 4 is not a new block: a block has a title above its timeline
        blocks.append({"timeline_row": r, "start": start, "title": title, "kind": tl[0]})
    if len(blocks) < 2:
        return []
    for i, b in enumerate(blocks):
        b["end"] = blocks[i + 1]["start"] if i + 1 < len(blocks) else len(grid)
    return blocks


def analyse_grid(name: str, grid: list[list[Any]], *, excel: bool, formulas: dict[tuple[int, int], str] | None = None,
                 number_formats: dict[int, Counter] | None = None, truncated: bool = False,
                 calculated: set[tuple[int, int]] | None = None, header_row: int | None = None) -> dict:
    """Common analysis for one sheet / CSV. `grid` is row-major, 0-based.

    `calculated` holds the cells whose value was computed by formula_eval because the file had
    no saved result for them."""
    formulas = formulas or {}
    calculated = calculated or set()
    n_rows = len(grid)
    n_cols = max((len(r) for r in grid), default=0)
    grid = [list(r) + [None] * (n_cols - len(r)) for r in grid]

    def ref(r: int, c: int) -> str:
        return f"{get_column_letter(c + 1)}{r + 1}" if excel else f"row {r + 1}, col {c + 1}"

    hdr = header_row if header_row is not None else _header_row(grid)
    timeline = None
    if hdr is None:  # no text header: a row of period markers (model year index, years or dates) can serve
        for r in range(min(len(grid), 30)):
            timeline = _timeline(grid[r])
            if timeline:
                hdr = r
                break
    elif header_row is not None:
        timeline = _timeline(grid[hdr])
    data_start = (hdr + 1) if hdr is not None else 0
    marks = timeline[1] if timeline else {}
    headers = [marks[c] if c in marks else str(grid[hdr][c]).strip() if hdr is not None and not _is_blank(grid[hdr][c]) else f"Column {get_column_letter(c + 1)}"
               for c in range(n_cols)]

    columns = []
    for c in range(n_cols):
        vals = [grid[r][c] for r in range(data_start, n_rows)]
        nums = [parse_number(v) for v in vals]
        numeric = sum(1 for v, _ in nums if v is not None)
        text_numbers = sum(1 for v, t in nums if v is not None and t)
        missing = sum(1 for v in vals if _is_blank(v))
        dates = sum(1 for v in vals if isinstance(v, (dt.date, dt.datetime)))
        dtype = "empty" if missing == len(vals) else "date" if dates and dates >= (len(vals) - missing) * 0.6 else \
            "number" if numeric >= (len(vals) - missing) * 0.6 else "text"
        col = {"index": c, "letter": get_column_letter(c + 1) if excel else str(c + 1), "name": headers[c], "dtype": dtype,
               "missing": missing, "numeric": numeric, "numbers_stored_as_text": text_numbers}
        if number_formats and c in number_formats and number_formats[c]:
            col["number_format"] = number_formats[c].most_common(1)[0][0]
        columns.append(col)

    # duplicates among data rows (ignoring fully blank rows)
    seen: Counter = Counter(tuple(_jsonable(v) for v in row) for row in grid[data_start:] if any(not _is_blank(v) for v in row))
    duplicates = sum(n - 1 for n in seen.values() if n > 1)

    # Series candidates (for forecasting / statements): numeric columns and labelled numeric rows.
    series = []
    for col in columns:
        if col["dtype"] == "number" and col["numeric"] >= 3:
            c = col["index"]
            vals, refs, labels = [], [], []
            for r in range(data_start, n_rows):
                v, _ = parse_number(grid[r][c])
                if v is not None:
                    vals.append(v)
                    refs.append(ref(r, c))
                    lab = grid[r][0] if c != 0 else None
                    labels.append(str(_jsonable(lab)) if not _is_blank(lab) else str(r + 1))
            series.append({"id": f"col:{c}", "label": col["name"], "orientation": "column", "values": vals,
                           "refs": refs, "period_labels": labels,
                           "calculated_values": sum(1 for r in range(data_start, n_rows) if (r, c) in calculated)})
    label_col = next((c["index"] for c in columns if c["dtype"] == "text"), None)
    sparse_rows = []  # labelled rows with exactly one figure: not a series, but never to be silently ignored
    if label_col is not None:
        for r in range(data_start, n_rows):
            label = grid[r][label_col]
            if _is_blank(label) or not isinstance(label, str):
                continue
            vals, refs, plabels, calc = [], [], [], 0
            for c in range(label_col + 1, n_cols):
                v, _ = parse_number(grid[r][c])
                if v is not None:
                    vals.append(v)
                    refs.append(ref(r, c))
                    plabels.append(headers[c])
                    calc += (r, c) in calculated
            if len(vals) == 1 and isinstance(label, str):
                sparse_rows.append(label.strip())
            if len(vals) >= 2:
                series.append({"id": f"row:{r}", "label": label.strip(), "orientation": "row", "values": vals,
                               "refs": refs, "period_labels": plabels, "calculated_values": calc})
            if len(series) >= 300:
                break

    # Heading rows (a label with no figures, for example CASH FROM OPERATING) give meaning to lines such as "Subtotal" below them.
    headings = []
    if label_col is not None:
        for r in range(data_start, n_rows):
            lab = grid[r][label_col]
            if isinstance(lab, str) and lab.strip() and all(_is_blank(v) for c, v in enumerate(grid[r]) if c != label_col):
                headings.append({"row": r, "text": lab.strip()})
                if len(headings) >= 300:
                    break

    warnings = []
    if truncated:
        warnings.append(f"Only the first {MAX_ROWS} rows and {MAX_COLS} columns were analysed.")
    if duplicates:
        warnings.append(f"{duplicates} duplicate data row(s) found.")
    if any(c["numbers_stored_as_text"] for c in columns):
        warnings.append("Some numbers are stored as text and were converted; please confirm them.")
    if hdr is None and n_rows:
        warnings.append("No header row detected; generic column names were used.")
    if timeline and timeline[0] == "index":
        warnings.append("The columns are model year numbers (for example Year -2 to Year 5), not calendar years; the last column is the final "
                        "year of the model, which may be a projection. Check which columns are actuals before relying on a ratio.")
    if calculated:
        examples = ", ".join(ref(r, c) for r, c in sorted(calculated)[:3])
        warnings.append(f"{len(calculated)} formula result(s) were not saved in the file, so Finance Intelligence "
                        f"Studio calculated them (e.g. {examples}; shown highlighted). Check a few against Excel "
                        "before relying on them.")
    missing_formula_cache = sum(1 for (r, c) in formulas if r < n_rows and c < n_cols and _is_blank(grid[r][c]))
    if missing_formula_cache:
        warnings.append(f"{missing_formula_cache} formula cell(s) have no result and could not be calculated here, so "
                        "they are left blank (not treated as zero). Open the file in Excel or LibreOffice, save it, "
                        "and upload it again to include them.")

    preview_rows = [[_jsonable(v) for v in row] for row in grid[:PREVIEW_ROWS]]
    return {
        "name": name,
        "n_rows": n_rows,
        "n_cols": n_cols,
        "header_row": (hdr + 1) if hdr is not None else None,
        "columns": columns,
        "preview": {"rows": preview_rows, "first_row_number": 1, "column_letters": [get_column_letter(i + 1) for i in range(n_cols)]},
        "formula_count": len(formulas),
        "formula_samples": [{"cell": ref(r, c), "formula": f} for (r, c), f in list(formulas.items())[:20]],
        "formulas_without_cached_value": missing_formula_cache,
        "formulas_calculated": len(calculated),
        "calculated_cells": [ref(r, c) for r, c in sorted(calculated) if r < PREVIEW_ROWS],
        "duplicate_rows": duplicates,
        "series": series,
        "sparse_rows": sparse_rows,
        "headings": headings,
        "warnings": warnings,
        **({"timeline": timeline[0]} if timeline else {}),
    }


def parse_xlsx(data: bytes) -> dict:
    wb_f = load_workbook(io.BytesIO(data), read_only=True, data_only=False)
    wb_v = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    raw = []  # (title, grid, formulas, number formats, truncated)
    try:
        for ws_f in wb_f.worksheets:
            ws_v = wb_v[ws_f.title]
            grid: list[list[Any]] = []
            formulas: dict[tuple[int, int], str] = {}
            fmts: dict[int, Counter] = {}
            truncated = False
            for r, (row_f, row_v) in enumerate(zip(ws_f.iter_rows(max_col=MAX_COLS), ws_v.iter_rows(max_col=MAX_COLS))):
                if r >= MAX_ROWS:
                    truncated = True
                    break
                vals = []
                for c, (cf, cv) in enumerate(zip(row_f, row_v)):
                    fv = getattr(cf, "value", None)
                    if isinstance(fv, str) and fv.startswith("="):
                        formulas[(r, c)] = fv
                    v = getattr(cv, "value", None)
                    vals.append(v)
                    if isinstance(v, (int, float)) and not isinstance(v, bool):
                        nf = getattr(cv, "number_format", None)
                        if nf and nf != "General":
                            fmts.setdefault(c, Counter())[nf] += 1
                grid.append(vals)
            if ws_f.max_column and ws_f.max_column > MAX_COLS:
                truncated = True
            raw.append((ws_f.title, grid, formulas, fmts, truncated))
    finally:
        wb_f.close()
        wb_v.close()

    computed = _calculate_missing_results(raw)
    sheets = []
    for title, grid, formulas, fmts, truncated in raw:
        results = computed.get(title, {})
        for (r, c), v in results.items():
            grid[r][c] = v
        # Trim trailing empty rows and columns (read-only mode pads rows to max_col), but never
        # cut off a cell that holds a formula, even when it has no value.
        keep_rows = max((r + 1 for r, _ in formulas), default=0)
        while len(grid) > keep_rows and all(_is_blank(v) for v in grid[-1]):
            grid.pop()
        width = max((max((i + 1 for i, v in enumerate(row) if not _is_blank(v)), default=0) for row in grid), default=0)
        width = max([width] + [c + 1 for r, c in formulas if r < len(grid)])
        grid = [row[:width] for row in grid]
        block_sheets = []
        for b in split_blocks(grid):
            lo, hi = b["start"], b["end"]
            only = [row if lo <= r < hi else [None] * len(row) for r, row in enumerate(grid)]
            part = analyse_grid(f"{title} · {b['title']}", only, excel=True, formulas={k: v for k, v in formulas.items() if lo <= k[0] < hi},
                                number_formats=fmts, truncated=truncated, header_row=b["timeline_row"],
                                calculated={k for k in results if lo <= k[0] < hi and k[0] < len(grid)})
            if len(part["series"]) < 3:
                continue  # not a block of figures
            part["section"] = {"type": _block_type(b["title"]), "title": b["title"], "parent": title, "first_row": lo + 1, "last_row": hi}
            part["preview"] = {"rows": [[_jsonable(v) for v in row] for row in grid[lo:lo + PREVIEW_ROWS]], "first_row_number": lo + 1,
                               "column_letters": [get_column_letter(i + 1) for i in range(max((len(r) for r in grid), default=0))]}
            block_sheets.append(part)
        if len(block_sheets) >= 2:
            sheets.extend(block_sheets)  # the stacked statements replace the combined sheet
            continue
        sheet = analyse_grid(title, grid, excel=True, formulas=formulas, number_formats=fmts, truncated=truncated,
                             calculated={k for k in results if k[0] < len(grid)})
        if find_layout(grid[:400]):
            sheet["layout"] = "t_account"  # a two-sided (To / By) Trading and Profit & Loss account
        sheets.append(sheet)
    return {"kind": "tabular", "sheets": sheets}


def _calculate_missing_results(raw: list) -> dict[str, dict[tuple[int, int], Any]]:
    """Compute formula cells that have no saved result, across all sheets.

    Returns {sheet: {(row, col): value}}. Cells whose formula is unsupported, or whose result is
    an Excel error, are left out, so they stay blank rather than becoming a made-up number."""
    ev = WorkbookEvaluator({t: g for t, g, *_ in raw}, {t: f for t, _, f, *_ in raw})
    out: dict[str, dict[tuple[int, int], Any]] = {}
    for title, grid, formulas, _, _ in raw:
        for (r, c) in sorted(formulas):
            if r >= len(grid) or c >= len(grid[r]) or not _is_blank(grid[r][c]):
                continue
            try:
                v = ev.cell(title, r, c)
            except (Unsupported, FormulaError, RecursionError):
                continue
            if isinstance(v, FormulaError) or _is_blank(v):
                continue
            if isinstance(v, float) and (v != v or v in (float("inf"), float("-inf"))):
                continue
            out.setdefault(title, {})[(r, c)] = v
    return out


def parse_xls(data: bytes) -> dict:
    import xlrd  # optional dependency, listed in pyproject

    book = xlrd.open_workbook(file_contents=data, on_demand=True)
    sheets = []
    for sh in book.sheets():
        rows = min(sh.nrows, MAX_ROWS)
        grid = []
        for r in range(rows):
            row = []
            for c in range(min(sh.ncols, MAX_COLS)):
                cell = sh.cell(r, c)
                if cell.ctype == xlrd.XL_CELL_DATE:
                    row.append(xlrd.xldate.xldate_as_datetime(cell.value, book.datemode))
                elif cell.ctype in (xlrd.XL_CELL_EMPTY, xlrd.XL_CELL_BLANK):
                    row.append(None)
                else:
                    row.append(cell.value)
            grid.append(row)
        s = analyse_grid(sh.name, grid, excel=True, truncated=sh.nrows > MAX_ROWS or sh.ncols > MAX_COLS)
        s["warnings"].append("Legacy .xls: formulas are not available, only stored values.")
        sheets.append(s)
    return {"kind": "tabular", "sheets": sheets}


def decode_text(data: bytes) -> tuple[str, str | None]:
    for enc in ("utf-8-sig", "utf-16"):
        try:
            if enc == "utf-16" and not (data.startswith(b"\xff\xfe") or data.startswith(b"\xfe\xff")):
                continue
            return data.decode(enc), None
        except UnicodeDecodeError:
            continue
    try:
        return data.decode("cp1252"), "File is not valid UTF-8; decoded as Windows-1252 (typical for Excel exports). Check accented characters."
    except UnicodeDecodeError:
        return data.decode("latin-1"), "File is not valid UTF-8; decoded as Latin-1. Some characters may be wrong."


def parse_delimited(data: bytes, delimiter: str | None = None) -> dict:
    text, warn = decode_text(data)
    if delimiter is None:
        try:
            delimiter = csv.Sniffer().sniff(text[:20000], delimiters=",;\t|").delimiter
        except csv.Error:
            delimiter = ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    grid, truncated = [], False
    for i, row in enumerate(reader):
        if i >= MAX_ROWS:
            truncated = True
            break
        grid.append([None if not c.strip() else c for c in row[:MAX_COLS]])
    grid, converted = normalise_decimal_commas(grid)
    sheet = analyse_grid("Data", grid, excel=False, truncated=truncated)
    if warn:
        sheet["warnings"].append(warn)
    if converted:
        sheet["warnings"].append(f"{converted} number(s) use a decimal comma (for example 11000,50) and were read as 11000.50. "
                                 "Check a few against the source.")
    ragged = ragged_rows(grid)
    if ragged:
        sheet["warnings"].append(f"{ragged} row(s) have more columns than the rest. Numbers written like 11,000 must be in quotes in a "
                                 "comma-separated file, otherwise the comma splits them into separate columns. Check those rows or re-export the file.")
    sheet["delimiter"] = {"\t": "tab"}.get(delimiter, delimiter)
    return {"kind": "tabular", "sheets": [sheet]}


_THOUSANDS = re.compile(r"^\(?-?\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?\)?$")
_DECIMAL_COMMA = re.compile(r"^\(?-?(?:\d+|\d{1,3}(?:\.\d{3})+),\d+\)?$")


def normalise_decimal_commas(grid: list[list[Any]]) -> tuple[list[list[Any]], int]:
    """Read "11000,50" and "1.234,56" as 11000.50 and 1234.56 when the file clearly uses a decimal comma.

    The whole file is judged together: if any cell is written with thousands commas (12,480 or 1,23,456) the file
    uses English-style numbers and nothing is changed, because 12,480 would otherwise be ambiguous."""
    thousands = decimals = 0
    for row in grid:
        for c in row:
            if isinstance(c, str):
                t = _CURRENCY.sub("", c).strip().replace(" ", "").rstrip("%")
                if _THOUSANDS.match(t):
                    thousands += 1
                elif _DECIMAL_COMMA.match(t):
                    decimals += 1
    if not decimals or thousands:
        return grid, 0
    out, n = [], 0
    for row in grid:
        new = []
        for c in row:
            if isinstance(c, str):
                t = _CURRENCY.sub("", c).strip().replace(" ", "").rstrip("%")
                if _DECIMAL_COMMA.match(t):
                    neg = t.startswith("(") and t.endswith(")")
                    core = t.strip("()").replace(".", "").replace(",", ".")
                    c = f"({core})" if neg else core
                    n += 1
            new.append(c)
        out.append(new)
    return out, n


def ragged_rows(grid: list[list[Any]]) -> int:
    """Rows wider than the usual row width (trailing blanks ignored): a sign that unquoted commas split a number."""
    widths = []
    for row in grid:
        w = len(row)
        while w and _is_blank(row[w - 1]):
            w -= 1
        if w:
            widths.append(w)
    if not widths:
        return 0
    usual = Counter(widths).most_common(1)[0][0]
    return sum(1 for w in widths if w > usual)
