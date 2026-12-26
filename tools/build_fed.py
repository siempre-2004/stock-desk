"""Rebuild the six-year archive of regular FOMC policy announcements.

Offline transcription of official target ranges. Each source is linked in fed.json.
Calendar: https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm
Prior: https://www.federalreserve.gov/newsevents/pressreleases/monetary20201216a.htm
Dates below are New York publication dates, not effective dates or minutes dates.
The target range width was 25 bp in every statement in this sample.
"""
import argparse
from collections import Counter
from datetime import datetime
import json
from pathlib import Path
from zoneinfo import ZoneInfo

OUTPUT = Path(__file__).resolve().parents[1] / "lab" / "fed.json"
FED = "https://www.federalreserve.gov/newsevents/pressreleases/monetary{}a.htm"

# (MMDD, lower bound in basis points). All statements released at 2 pm ET.
DECISIONS = {
    2021: [("0127", 0), ("0317", 0), ("0428", 0), ("0616", 0),
           ("0728", 0), ("0922", 0), ("1103", 0), ("1215", 0)],
    2022: [("0126", 0), ("0316", 25), ("0504", 75), ("0615", 150),
           ("0727", 225), ("0921", 300), ("1102", 375), ("1214", 425)],
    2023: [("0201", 450), ("0322", 475), ("0503", 500), ("0614", 500),
           ("0726", 525), ("0920", 525), ("1101", 525), ("1213", 525)],
    2024: [("0131", 525), ("0320", 525), ("0501", 525), ("0612", 525),
           ("0731", 525), ("0918", 475), ("1107", 450), ("1218", 425)],
    2025: [("0129", 425), ("0319", 425), ("0507", 425), ("0618", 425),
           ("0730", 425), ("0917", 400), ("1029", 375), ("1210", 350)],
    2026: [("0128", 350), ("0318", 350), ("0429", 350), ("0617", 350),
           ("0729", 350), ("0916", 375), ("1028", 375), ("1209", 400)],
}


def build():
    last = 0  # December 2020 target range was 0.00% to 0.25%.
    new_york, beijing = ZoneInfo("America/New_York"), ZoneInfo("Asia/Shanghai")
    rows = []
    for year, decisions in DECISIONS.items():
        if len(decisions) != 8:
            raise ValueError(f"Incomplete FOMC calendar for {year}")
        for mmdd, low in decisions:
            stamp = f"{year}{mmdd}"
            release = datetime.strptime(stamp, "%Y%m%d").replace(hour=14, tzinfo=new_york)
            day = release.astimezone(beijing).date().isoformat()
            if rows and rows[-1]["date"] >= day:
                raise ValueError(f"Duplicate or out-of-order meeting {stamp}")
            change = low - last
            span = f"{low / 100:.2f}% 至 {(low + 25) / 100:.2f}%"
            if change:
                action = "加息" if change > 0 else "降息"
                title = f"美联储{action} {abs(change)} 个基点，联邦基金利率目标区间调整至 {span}"
            else:
                title = f"美联储将联邦基金利率目标区间维持在 {span}"
            # This encodes an easing/tightening hypothesis, not the market response.
            rows.append(dict(date=day, title=title, source="美联储", url=FED.format(stamp),
                             group="fed", signal=(change < 0) - (change > 0)))
            last = low
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    rows = build()
    if parser.parse_args().write:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        body = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows)
        OUTPUT.write_text("[\n" + body + "\n]\n", encoding="utf-8")
    elif json.loads(OUTPUT.read_text(encoding="utf-8")) != rows:
        raise SystemExit("FOMC data do not match the calendar")
    print(len(rows), "meetings", Counter(r["signal"] for r in rows))

