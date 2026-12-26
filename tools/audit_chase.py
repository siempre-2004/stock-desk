"""Recompute close-based chase risk from the six-year archive, without the UI.

Run python3 tools/audit_chase.py from the repository root. All comparisons
use integer prices (fen) and share counts. The first day of the horizon is
the trading day AFTER the signal. Day zero can be another window's last day.
"""
import gzip
import json
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from statistics import mean, median

DATA = Path(__file__).resolve().parents[1] / "lab" / "data"
HUBEI = "000665"
EXAMPLES = {"2026-11-13", "2026-11-16"}


def load():
    meta = json.loads((DATA / "index.json").read_bytes())
    days = meta["days"]
    assert sorted(set(days)) == days and days[-1] == meta["end"]
    all_rows = {}
    for sector_id, sector in enumerate(meta["sectors"]):
        with gzip.open(DATA / f"bars{sector_id}.bin") as src:
            stocks = json.load(src)
        for code, rows in stocks.items():
            assert code not in all_rows and meta["stocks"][code]["sector"] == sector
            by_date = {row[0]: row for row in rows}
            assert len(by_date) == len(rows) == meta["stocks"][code]["count"]
            assert list(by_date) == sorted(by_date) and set(by_date).issubset(days)
            # A missing stock date stays missing at its market calendar position.
            all_rows[code] = [by_date.get(day) for day in days]
    assert len(all_rows) == 60 and set(all_rows) == set(meta["stocks"])
    return days, all_rows


def change(value, start):
    return 100 * (value - start) / start


@dataclass(frozen=True)
class Case:
    code: str
    date: str
    previous: int
    high: int
    base: int
    volume: int
    volume_sum: int
    future: tuple

    @property
    def trigger(self):
        return (100 * self.base >= 108 * self.previous
                and 100 * self.base >= 97 * self.high)

    @property
    def high_volume(self):
        return 10 * self.volume >= 3 * self.volume_sum

    @property
    def hit(self):
        return 10 * min(self.future) <= 9 * self.base

    @property
    def trough(self):
        return self.future.index(min(self.future)) + 1

    def ret(self, offset):
        return change(self.future[offset - 1], self.base)


def evaluate(code, window):
    assert len(window) == 40 and all(row and len(row) == 6 for row in window)
    today = window[19]
    return Case(code, today[0], window[14][4], max(row[2] for row in window[:20]),
                today[4], today[5], sum(row[5] for row in window[14:19]),
                tuple(row[4] for row in window[20:]))


def collect(days, stocks):
    cases, counts = [], Counter()
    for code, quotes in stocks.items():
        next_allowed = 0
        for i in range(19, len(days) - 20):
            day = days[i]
            if not "2021" <= day[:4] <= "2026":
                continue
            window = quotes[i - 19:i + 21]
            if not all(row and len(row) == 6 for row in window):
                continue
            record = evaluate(code, window)
            if not record.trigger:
                continue
            counts["complete_trigger"] += 1
            if day[:4] != days[i + 20][:4]:
                counts["year_crossing"] += 1
                continue
            if i < next_allowed:
                counts["overlap"] += 1
                continue
            cases.append(record)
            next_allowed = i + 20
    assert counts["complete_trigger"] == len(cases) + counts["overlap"] + counts["year_crossing"]
    return cases, counts


def describe(label, cases):
    if not cases:
        print(label, "无样本")
        return
    hits = [c for c in cases if c.hit]
    print(f"{label}  {len(hits)}/{len(cases)} ({len(hits)/len(cases):.2%})", end="")
    for horizon in [5, 20]:
        values = [c.future[horizon - 1] - c.base for c in cases]
        up, flat = sum(v > 0 for v in values), values.count(0)
        print(f"  +{horizon}日 ↑{up} ↓{len(cases)-up-flat} 平{flat}"
              f" 均值{mean(c.ret(horizon) for c in cases):+.2f}%", end="")
    if hits:
        print(f"  遇险后最低收盘相对基准日中位数 +{median(c.trough for c in hits):g}日", end="")
    print()


def example(record, days, included):
    i = days.index(record.date)
    volume = record.volume * 5 / record.volume_sum
    print(record.code, record.date, f"收盘 {record.base/100:.2f} 元",
          f"近5日 {change(record.base, record.previous):+.2f}%",
          f"相对20日高 {change(record.base, record.high):+.2f}%",
          f"量 {volume:.2f}倍", "触发" if record.trigger else "未触发",
          "入样" if included else "未入样")
    for title, h in [("第5日", 5), ("第20日", 20), ("最低收盘", record.trough)]:
        print(f"  {title}  +{h}日  {days[i+h]}  {record.future[h-1]/100:.2f}元"
              f"  {record.ret(h):+.2f}%")
    first = next((j for j, c in enumerate(record.future, 1)
                  if 10 * c <= 9 * record.base), None)
    if first:
        print(f"  首次收盘跌幅达10%  +{first}日  {days[i+first]}")


def main():
    days, stocks = load()
    cases, counts = collect(days, stocks)
    print("完整触发及剔除", dict(counts))
    print("风险笔数/样本数（未来20日任一收盘较触发收盘跌至少10%）")
    groups = [(str(year), str(year)) for year in range(2021, 2027)]
    groups += [("2021", "2023"), ("2024", "2026"), ("2021", "2026")]
    for start, end in groups:
        group = [c for c in cases if start <= c.date[:4] <= end]
        describe(start if start == end else start + "–" + end, group)
        if start != end:
            describe("  放量", [c for c in group if c.high_volume])
            describe("  未放量", [c for c in group if not c.high_volume])
    company = [c for c in cases if c.code == HUBEI]
    describe("湖北广电", company)
    print("湖北广电独立复盘，不重复计入上表")
    for day in sorted(EXAMPLES):
        idx = days.index(day)
        c = evaluate(HUBEI, stocks[HUBEI][idx - 19:idx + 21])
        example(c, days, c in company)
    print("跌幅以触发日收盘为基准，未使用盘中最低价或期间峰值。")
    print("选股与事后排除缺失、权益变动会影响结果。按年隔离观察期不能消除同日个股相关性。")


if __name__ == "__main__":
    main()
