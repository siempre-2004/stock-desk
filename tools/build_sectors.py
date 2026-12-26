"""Verify the dated industry list and close snapshot used by the stock finder.

Source lists:
  https://data.eastmoney.com/gzfx/list.html (valuation table, TRADE_DATE filter)
  https://www.cninfo.com.cn/new/data/szse_stock.json (via tools/names.py)
  https://hq.sinajs.cn/list=sz000665 (Sina close, previous close, volume, date)

python3 tools/build_sectors.py                         # offline consistency
python3 tools/build_sectors.py --fetch                 # compare historical source
python3 tools/build_sectors.py --fetch --sina --cache /tmp/desk-20261225 --write

Sina only serves its latest session. Use cached same-day responses once the
session rolls. To reproduce this exact release from Eastmoney only, omit
--sina. NO_TRADE records the zero-volume exceptions from the Sina cross-check.
This directory is a dated intersection, not a live listing-status service.
"""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
SECTORS = ROOT / "kit" / "sectors.json"
QUOTES = ROOT / "kit" / "quotes.json"
DAY = "2026-12-25"
# Archived exceptions for DAY only. Never reuse for a new session.
NO_TRADE = {"000610", "000656", "600180", "600491", "603213", "603359", "605300", "688311"}
COUNT = {"SH": 2318, "SZ": 2906, "BJ": 360}
API = "https://datacenter-web.eastmoney.com/api/data/v1/get"
COLS = "SECURITY_CODE,SECURITY_NAME_ABBR,SECUCODE,TRADE_DATE,BOARD_NAME,CLOSE_PRICE,CHANGE_RATE,TRADE_MARKET"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(url, referer, cache, name):
    path = cache / name if cache else None
    if path and path.is_file():
        return path.read_bytes()
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": referer})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=30) as response:
                data = response.read()
            if path:
                path.write_bytes(data)
            return data
        except OSError:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def market(code):
    require(re.fullmatch(r"(?:00[0-3]|30[0-2]|60[0135]|688|920)[0-9]{3}", code), code)
    return "SH" if code.startswith("6") else "BJ" if code.startswith("920") else "SZ"


def percent(rate):
    return float(rate.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def eastmoney(names, cache):
    def page(i):
        params = dict(reportName="RPT_VALUEANALYSIS_DET", columns=COLS,
                      sortColumns="SECURITY_CODE", sortTypes=1, pageSize=500,
                      pageNumber=i, source="WEB", client="WEB",
                      filter=f"(TRADE_DATE='{DAY}')")
        raw = read(API + "?" + urlencode(params), "https://data.eastmoney.com/",
                   cache, f"sectorQuote{i}.json")
        result = json.loads(raw, parse_float=Decimal)["result"]
        require(result and result["pages"] == 12 and result["count"] == 5585,
                f"Recheck source count and pagination on page {i}")
        return result["data"]

    sectors = defaultdict(list)
    quotes = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = [item for batch in pool.map(page, range(1, 13)) for item in batch]
    codes = [item["SECURITY_CODE"] for item in rows]
    require(len(rows) == 5585 and codes == sorted(set(codes)), "Partial or overlapping pages")
    for item in rows:
        code = item["SECURITY_CODE"]
        require(item["TRADE_DATE"] == DAY + " 00:00:00", "Wrong session for " + code)
        if code == "689009":  # CDR, absent from CNINFO's A-share dictionary
            continue
        require(item["SECUCODE"] == code + "." + market(code), "Market mismatch " + code)
        require(names.get(code) == item["SECURITY_NAME_ABBR"], "Name mismatch " + code)
        sector = item["BOARD_NAME"]
        sectors[sector].append(code)
        if code in NO_TRADE:
            require(item["CHANGE_RATE"] == 0, "Recheck empty session " + code)
            continue
        fen = item["CLOSE_PRICE"] * 100
        require(fen > 0 and int(fen) == fen, "Invalid close " + code)
        quotes[code] = [int(fen), percent(Decimal(item["CHANGE_RATE"]))]
    return dict(sorted(sectors.items(), key=lambda x: (-len(x[1]), x[0]))), quotes


def verify_sina(quotes, cache):
    symbols = sorted(market(c).lower() + c for c in set(quotes) | NO_TRADE)

    def batch(group):
        raw = read("https://hq.sinajs.cn/list=" + ",".join(group),
                   "https://finance.sina.com.cn/", cache,
                   f"sectorSina{group[0]}-{group[-1]}.txt")
        pairs = re.findall(r'var hq_str_([a-z]{2}\d{6})="([^"]*)";', raw.decode("gb18030"))
        require(sorted(symbol for symbol, _ in pairs) == group, "Incomplete Sina batch")
        for symbol, text in pairs:
            code = symbol[2:]
            fields = text.split(",")
            require(len(fields) >= 32 and fields[30] == DAY and fields[31] >= "15:00:00",
                    f"{symbol} needs a closing snapshot for {DAY}")
            volume = int(fields[8])
            if code in NO_TRADE:
                require(volume == 0, "Unexpected volume " + code)
                continue
            previous, close = map(Decimal, fields[2:4])
            require(volume > 0 and previous > 0 and close > 0, "Invalid quote " + code)
            move = 100 * (close - previous) / previous
            require(close * 100 == quotes[code][0] and
                    abs(move - Decimal(str(quotes[code][1]))) <= Decimal("0.005"),
                    "Price or change mismatch " + code)

    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(batch, (symbols[i:i+200] for i in range(0, len(symbols), 200))))


def validate(names, sectors, quotes):
    codes = []
    for label, group in sectors.items():
        require(label and label != "-" and group == sorted(set(group)) and group,
                "Check industry " + str(label))
        codes.extend(group)
    require(len(sectors) == 128 and len(codes) == len(set(codes)), "Check sector mapping")
    require(Counter(map(market, codes)) == COUNT and set(codes) <= set(names),
            "Check market coverage and local name dictionary")
    require(set(quotes) == set(codes) - NO_TRADE, "Inconsistent quote coverage")
    for code, (fen, move) in quotes.items():
        require(type(fen) is int and fen > 0 and isinstance(move, (int, float))
                and move >= -100 and round(move, 2) == move, "Check quote " + code)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--sina", action="store_true")
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    names = json.loads((ROOT / "learn" / "names.json").read_bytes())
    if args.cache:
        args.cache.mkdir(parents=True, exist_ok=True)
    if args.fetch or args.write:
        sectors, quotes = eastmoney(names, args.cache)
    else:
        sectors = json.loads(SECTORS.read_bytes())
        quotes = json.loads(QUOTES.read_bytes())
    validate(names, sectors, quotes)
    if args.sina:
        verify_sina(quotes, args.cache)
    for path, obj in [(SECTORS, sectors), (QUOTES, quotes)]:
        if args.write:
            path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n",
                            encoding="utf-8")
        else:
            require(obj == json.loads(path.read_bytes()), f"Source changed for {path.name}")
    print(DAY, len(sectors), "industries,", sum(map(len, sectors.values())), "A shares,",
          len(quotes), "closing quotes,", len(NO_TRADE), "without volume")


if __name__ == "__main__":
    main()
