"""Rebuild the historical daily large-order net flow archive.

Public Sina Finance stock money flow, 历史成交分布:
https://vip.stock.finance.sina.com.cn/moneyflow/#!ssfx!sz000665
Use r0_net (超大单) + r1_net (大单), not netamount (all sizes).
Amounts describe classified trades, not the identity of their owners.

From the repository root run:
python3 tools/build_flow.py --cache /tmp/stockdesk-flow
"""
import argparse
import concurrent.futures as futures
import gzip
import json
import time
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.request import Request, urlopen

LAB = Path(__file__).resolve().parents[1] / 'lab'
URL = ('https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/'
       'MoneyFlow.ssl_qsfx_lscjfb?daima={}&page=1&num=1600&sort=opendate&asc=0')


def load(code, cache):
    path = cache / (code + '.json')
    if path.exists():
        return json.loads(path.read_bytes())
    symbol = ('sh' if code.startswith('6') else 'sz') + code
    for attempt in range(3):
        try:
            time.sleep(.35)
            request = Request(URL.format(symbol), headers={'User-Agent': 'Mozilla/5.0'})
            with urlopen(request, timeout=28) as reply:
                data = json.load(reply)
            if not isinstance(data, list) or len(data) < 1300:
                raise ValueError(code + ' insufficient flow history')
            path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')), encoding='utf-8')
            return data
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2**attempt)


def source_bars():
    groups = json.loads((LAB / 'universe.json').read_bytes())
    bars = {}
    for i, codes in enumerate(groups.values()):
        panel = json.loads(gzip.decompress((LAB / 'data' / f'bars{i}.bin').read_bytes()))
        if set(panel) != set(codes):
            raise ValueError('Inconsistent stock group ' + str(i))
        bars.update(panel)
    return bars


def combine(bar, row):
    """Use actual reported order buckets, never fill from nearby days or OHLCV.

    The feed's trade field may be an intraday quote and is not an official
    close. Its four amounts describe classified activity, not exact exchange
    turnover. Reject quotes outside the daily price range and grossly
    inconsistent activity (>10% outside the low/high × volume envelope).
    """
    if row is None:
        return None, 'missing'
    day, _, high, low, _, volume = bar[:6]
    if row['opendate'] != day:
        raise ValueError('Dates differ on ' + day)
    quote = Decimal(row['trade']) * 100
    amounts = [Decimal(row['r' + str(i)]) for i in range(4)]
    nets = [Decimal(row['r' + str(i) + '_net']) for i in range(4)]
    if not low <= quote <= high:
        return None, 'quote'
    if sum(nets) != Decimal(row['netamount']):
        return None, 'net_sum'
    if any(amount < abs(net) for amount, net in zip(amounts, nets)):
        return None, 'bucket'
    net = nets[0] + nets[1]
    total = sum(amounts)
    if not (9 * low * volume <= 1000 * total <= 11 * high * volume):
        return None, 'coverage'
    if not total or abs(net) * 100 > high * volume:
        return None, 'amount'
    # Integer yuan. The denominator is Sina's four classified buckets only.
    return [int(v.to_integral_value(rounding=ROUND_HALF_UP)) for v in (net, total)], 'ok'


def build(cache, output):
    from collections import Counter
    bars = source_bars()
    counts = Counter()
    result = {}

    def fetch_one(code):
        data = load(code, cache)
        rows = {r['opendate']: r for r in data}
        if len(rows) != len(data):
            raise ValueError(code + ' duplicate dates')
        start, end = bars[code][0][0], bars[code][-1][0]
        if min(rows) > start or max(rows) < end:
            raise ValueError(code + ' insufficient date coverage, preserve the existing archive')
        return code, rows

    with futures.ThreadPoolExecutor(4) as pool:
        for code, quotes in pool.map(fetch_one, bars):
            cells = []
            for bar in bars[code]:
                item, status = combine(bar, quotes.get(bar[0]))
                if bar[0] >= '2021-01-01':
                    counts[status] += 1
                cells.append(item)
            if cells.count(None) > len(cells) / 3:
                raise ValueError(code + ' too many gaps')
            result[code] = cells

    # Arrays include the warm-up rows and align by index to data/bars*.bin.
    # A null cell means no usable observation. A zero net is preserved.
    data = json.dumps(result, separators=(',',':')).encode('ascii')
    packed = gzip.compress(data, compresslevel=9, mtime=0)
    if json.loads(gzip.decompress(packed)) != result:
        raise ValueError('Compression check failed')
    output.write_bytes(packed)
    print('Stocks', len(result), '2021 onwards', dict(counts), 'bytes', len(packed))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=LAB/'flows.bin')
    opts = parser.parse_args()
    opts.cache.mkdir(parents=True, exist_ok=True)
    build(opts.cache, opts.output)
