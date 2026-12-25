"""Inputs that used to hang a parser, crash a request or become a live spreadsheet formula."""
import io
import time

from openpyxl import load_workbook

from app.files import documents, formula_eval, unstructured
from app.payments import signature_valid
from app.reports import builder


def _evaluate(formula):
    return formula_eval.WorkbookEvaluator({"S": [[None]]}, {"S": {}}).evaluate(formula, "S")


def test_powers_work_left_to_right_like_excel():
    assert _evaluate("=2^3^2") == 64
    assert _evaluate("=-2^2") == 4


def test_huge_round_and_runaway_text_are_refused():
    for formula in ("=ROUND(1,100000000)",):
        try:
            _evaluate(formula)
        except formula_eval.Unsupported:
            continue
        raise AssertionError(formula)
    doubling = {(0, 0): '="xxxxxxxxxx"', **{(i, 0): f"=A{i}&A{i}" for i in range(1, 40)}}
    ev = formula_eval.WorkbookEvaluator({"S": [[None] for _ in range(40)]}, {"S": doubling})
    try:
        ev.cell("S", 39, 0)
    except formula_eval.Unsupported:
        return
    raise AssertionError("text grew without limit")


def test_hostile_text_is_parsed_quickly():
    start = time.perf_counter()
    documents._java_outline("public" + " " * 20000 + "x")
    documents._sql_outline("/*" * 20000 + " UPDATE a " * 5000)
    unstructured.markdown_tables("|a\n|" + " " * 20000 + "x")
    assert time.perf_counter() - start < 5
    assert documents._java_outline("public static void main(String[] args) { if (a) { } }")["methods"] == ["main"]


def test_non_ascii_signature_is_rejected_not_an_error():
    assert not signature_valid(key_secret="k", link_id="a", reference_id="b", status="paid", payment_id="c", signature="é" * 8)


def test_report_keeps_uploaded_text_as_text():
    data = builder.build_excel(builder.ReportInput(company="=1+1", periods=["FY25", "FY26"], sections=["statements", "ratios"],
                                                   lines=[builder.Line('=HYPERLINK("http://x","y")', "income", "revenue", [1.0, 2.0])]))
    wb = load_workbook(io.BytesIO(data))
    assert wb["Statements"]["A3"].data_type == "s"
    assert wb["Ratios"]["C2"].data_type == "f"  # the report's own formulas still calculate


def test_range_work_is_capped_across_the_workbook(monkeypatch):
    monkeypatch.setattr(formula_eval, "MAX_RANGE_READS", 100)
    ev = formula_eval.WorkbookEvaluator({"S": [[1]] * 60}, {"S": {}})
    ev.evaluate("=SUM(A1:A60)", "S")
    try:
        ev.evaluate("=SUM(A1:A60)", "S")
    except formula_eval.Unsupported:
        return
    raise AssertionError("no limit on range reads")


def test_bracketed_negatives_stay_negative():
    from app.files.tabular import parse_number
    assert parse_number("(-5)") == (-5.0, True)
    assert parse_number("(5)") == (-5.0, True)
    assert parse_number("(1,234.50)") == (-1234.5, True)
