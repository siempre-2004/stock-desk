"""Build 20-day sparkline closes in fen, in security directory order.

python3 tools/build_traces.py --cache /tmp/stockdesk-days
Use --sector-cache DIR to reuse optional sectorQuote1.json ... 12.json.
Sources: Eastmoney RPT_VALUEANALYSIS_DET, and the verified last-day
A-share listing in ../kit/quotes.json. These are unadjusted valuation
reference prices, which can remain flat during trading suspensions.
"""
import argparse
import gzip
import json
import time
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen, Request

ROOT = Path(__file__).resolve().parents[1]
END = '2026-12-25'
API = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
FIELDS = 'SECURITY_CODE,TRADE_DATE,CLOSE_PRICE'


def calendar():
    dates = json.loads((ROOT/'lab/data/index.json').read_bytes())['days']
    days = [day for day in dates if day <= END][-20:]
    if len(days) != 20 or days != sorted(set(days)) or days[-1] != END:
        raise ValueError('Expected 20 dates ending at ' + END)
    return days


def raw(day, cache, sector_cache=None):
    path = cache / (day + '.json')
    if path.is_file():
        return [json.loads(path.read_bytes())['result']]
    if sector_cache and day == END:
        pages = sorted(sector_cache.glob('sectorQuote*.json'))
        if pages:
            return [json.loads(p.read_bytes())['result'] for p in pages]
    url = API + urlencode(dict(reportName='RPT_VALUEANALYSIS_DET', columns=FIELDS,
                               sortColumns='SECURITY_CODE', sortTypes=1, pageSize=6000,
                               pageNumber=1, source='WEB', client='WEB',
                               filter=f"(TRADE_DATE='{day}')"))
    req = Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://data.eastmoney.com/'})
    for i in range(3):
        try:
            time.sleep(.4)
            with urlopen(req, timeout=35) as reply:
                body = reply.read()
            result = json.loads(body)['result']
            if not result or not result['data']:
                raise ValueError('Empty dataset for ' + day)
            path.write_bytes(body)
            return [result]
        except Exception:
            if i == 2:
                raise
            time.sleep(2**i)


def read(day, cache, sector_cache=None):
    pages = raw(day, cache, sector_cache)
    count = pages[0]['count']
    if not all(p['pages'] == len(pages) and p['count'] == count for p in pages):
        raise ValueError(day + ' missing pages')
    quotes = {}
    for page in pages:
        for row in page['data']:
            code = row['SECURITY_CODE']
            if (code in quotes or len(code) != 6 or not code.isdigit() or
                    row['TRADE_DATE'][:10] != day):
                raise ValueError(day + ' invalid row ' + code)
            if row['CLOSE_PRICE'] is None:
                quotes[code] = None
                continue
            price = Decimal(str(row['CLOSE_PRICE'])) * 100
            if price != int(price) or price <= 0:
                raise ValueError(day + ' invalid price ' + code)
            quotes[code] = int(price)
    if len(quotes) != count or count < 5000:
        raise ValueError(day + ' incomplete daily panel')
    print(day, count, flush=True)
    return quotes


def validate(panel, directory):
    if panel['days'] != calendar() or panel['data'].keys() != directory.keys():
        raise ValueError('Directory or calendar mismatch')
    for code, line in panel['data'].items():
        if len(line) != len(panel['days']) or line[-1] != directory[code][0]:
            raise ValueError(code + ' missing or mismatched last close')
        if any(v is not None and (type(v) is not int or v <= 0) for v in line):
            raise ValueError(code + ' invalid close')
    # Independently match all overlapping dates in the six-year study.
    seen = set()
    for file in (ROOT/'lab/data').glob('bars*.bin'):
        for code, bars in json.loads(gzip.decompress(file.read_bytes())).items():
            prices = {r[0]: r[4] for r in bars}
            for day, close in zip(panel['days'], panel['data'][code]):
                if day in prices and prices[day] != close:
                    raise ValueError(code + ' differs from historical archive on ' + day)
                if day in prices:
                    seen.add((day, code))
    if len(seen) < 1100:
        raise ValueError('Not enough overlapping historical prices')
    print(len(directory), 'tickers,', len(seen), 'verified against the long-term archive,',
          sum(line.count(None) for line in panel['data'].values()), 'empty cells')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--sector-cache', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT/'kit/traces.bin')
    parser.add_argument('--check', action='store_true', help='Validate local archive only')
    args = parser.parse_args()
    directory = json.loads((ROOT/'kit/quotes.json').read_bytes())
    if args.check:
        validate(json.loads(gzip.decompress(args.output.read_bytes())), directory)
        return
    if not args.cache:
        parser.error('--cache DIR is required to rebuild')
    args.cache.mkdir(exist_ok=True, parents=True)
    days = calendar()
    with ThreadPoolExecutor(max_workers=3) as pool:
        daily = list(pool.map(lambda d: read(d, args.cache, args.sector_cache), days))
    # Keep nulls before the IPO, on missing dates, or if price is absent.
    data = {code: [quotes.get(code) for quotes in daily] for code in directory}
    panel = dict(days=days, data=data)
    validate(panel, directory)
    payload = json.dumps(panel, separators=(',', ':')).encode('ascii')
    args.output.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))


if __name__ == '__main__':
    main()
