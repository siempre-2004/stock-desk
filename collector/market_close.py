"""Collect an A-share close on the same calendar as the three verified indices.

https://data.eastmoney.com/gzfx/list.html supplies the dated directory, valuation,
industry and reference price. https://hq.sinajs.cn/list=sz000665 supplies the
second close, previous benchmark, volume and turnover. Neither the company name
nor the industry label is an identifier. Join on exchange + six-digit code.

JSON quotes are [close in fen, percent change, turnover in whole CNY, shares,
market cap in whole CNY, P/E TTM, P/B MRQ]. Ratios can be negative or null.
Keep the independent lab archive and kit bootstrap files immutable.
"""
from collections import Counter, defaultdict
from datetime import time, timedelta
from decimal import Decimal, DecimalException, ROUND_HALF_UP
import gzip
import json
import logging
from pathlib import Path
from queue import Empty, Queue
import re
from threading import Thread
from time import sleep
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from indices import CN, _calendar

ROOT = Path(__file__).resolve().parents[1]
COLUMNS = ('SECURITY_CODE,SECURITY_NAME_ABBR,SECUCODE,TRADE_DATE,BOARD_NAME,'
           'CLOSE_PRICE,CHANGE_RATE,TOTAL_MARKET_CAP,PE_TTM,PB_MRQ')
API = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
SINA = 'https://hq.sinajs.cn/list='
WINDOW = 20
BUDGET = 80
# Sanity floors, not a fixed universe. New listings and delistings change daily.
MINIMUM = {'SH': 2000, 'SZ': 2500, 'BJ': 250}
PENDING = '待核对'
NO_TRADE = '无成交'


def _require(ok, reason):
    if not ok:
        raise ValueError(reason)


def _market(code):
    _require(re.fullmatch(r'(?:00[0-3]|30[0-2]|60[0135]|688|920)[0-9]{3}', code),
             'unknown A-share code')
    return 'SH' if code.startswith('6') else 'BJ' if code.startswith('92') else 'SZ'


def _coverage(codes, previous):
    counts = Counter(map(_market, codes))
    before = Counter(map(_market, previous))
    for venue, minimum in MINIMUM.items():
        _require(counts[venue] >= max(minimum, before[venue] * .97),
                 'incomplete ' + venue + ' coverage')


def _fetch(url, referrer, limit):
    req = Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': referrer})
    for attempt in range(2):
        try:
            with urlopen(req, timeout=12) as response:
                data = response.read(limit + 1)
            _require(0 < len(data) <= limit, 'unexpected payload size')
            return data
        except OSError:
            if attempt:
                raise
            sleep(1)


def _rows(day, raw):
    payload = json.loads(raw, parse_float=Decimal)
    result = payload['result']
    _require(payload['success'] and result and result['pages'] == 1 and
             len(result['data']) == result['count'], 'valuation file incomplete')
    rows = {}
    for row in result['data']:
        code = row['SECURITY_CODE']
        _require(row['TRADE_DATE'] == day + ' 00:00:00', 'different valuation date')
        if code.startswith('689'):  # Depositary receipts, not ordinary A shares.
            continue
        _require(code not in rows and row['SECUCODE'] == code + '.' + _market(code),
                 'duplicate or incorrect exchange')
        for key in ('SECURITY_NAME_ABBR', 'BOARD_NAME'):
            s = row[key]
            _require(isinstance(s, str) and 0 < len(s) <= 40 and s.strip() not in ('', '-')
                     and not re.search(r'[<>\x00-\x1f]', s), 'invalid label')
        rows[code] = row
    return rows


def _valuation(day):
    args = dict(reportName='RPT_VALUEANALYSIS_DET', columns=COLUMNS,
                sortColumns='SECURITY_CODE', sortTypes=1, pageSize=10000,
                pageNumber=1, source='WEB', client='WEB', filter=f"(TRADE_DATE='{day}')")
    raw = _fetch(API + urlencode(args), 'https://data.eastmoney.com/', 5_000_000)
    return _rows(day, raw)


def _sina(group, raw):
    pairs = re.findall(r'var hq_str_([a-z]{2}[0-9]{6})="([^"]*)";', raw.decode('gb18030'))
    _require(sorted(symbol for symbol, _ in pairs) == group, 'incomplete Sina response')
    return {symbol[2:]: line.split(',') for symbol, line in pairs}


def _batch(group):
    return _sina(group, _fetch(SINA + ','.join(group), 'https://finance.sina.com.cn/', 500_000))


def _prices(codes):
    """Limit concurrency. Workers have no access to the output file."""
    symbols = sorted(_market(c).lower() + c for c in codes)
    tasks, results = Queue(), Queue()
    for i in range(0, len(symbols), 200):
        tasks.put(symbols[i:i+200])
    count = tasks.qsize()

    def worker():
        while True:
            try:
                group = tasks.get_nowait()
            except Empty:
                break
            try:
                results.put(_batch(group))
            except Exception as error:
                results.put(error)
                break

    for _ in range(4):
        Thread(target=worker, daemon=True).start()
    output = {}
    for _ in range(count):
        part = results.get()
        if isinstance(part, Exception):
            raise part
        output.update(part)
    return output


def _optional(value, capital=False):
    if value is None:
        return None
    try:
        n = Decimal(str(value))
        if n.is_finite():
            if capital and 0 < n < 10**16:
                return int(n.quantize(Decimal(1), rounding=ROUND_HALF_UP))
            if not capital and abs(n) < 10**9:
                return float(n.quantize(Decimal('.01'), rounding=ROUND_HALF_UP))
    except DecimalException:
        pass
    return None


def _quote(day, row, fields):
    if len(fields) < 32 or fields[30] != day:
        return PENDING
    try:
        if time.fromisoformat(fields[31]) < time(15):
            return PENDING
        shares = int(fields[8])
        amount = Decimal(fields[9])
        change = Decimal(row['CHANGE_RATE'])
        if shares == amount == change == 0:
            return NO_TRADE
        ref, close, high, low = map(Decimal, fields[2:6])
        fen = close * 100
        if not (0 < shares < 10**13 and 0 < amount < 10**15 and 0 < ref < 10**6
                and 0 < low <= close <= high < 10**6 and int(fen) == fen
                and low - Decimal('.001') <= amount / shares <= high + Decimal('.001')):
            return PENDING
        pct = 100 * (close - ref) / ref
        if close != row['CLOSE_PRICE'] or abs(pct - change) > Decimal('.005'):
            return PENDING
        return [int(fen), float(change.quantize(Decimal('.01'), rounding=ROUND_HALF_UP)),
                int(amount.quantize(Decimal(1), rounding=ROUND_HALF_UP)), shares,
                _optional(row.get('TOTAL_MARKET_CAP'), True),
                _optional(row.get('PE_TTM')), _optional(row.get('PB_MRQ'))]
    except (DecimalException, ValueError, TypeError, OverflowError, KeyError):
        return PENDING


def _join(days, rows, prices, prior):
    _coverage(rows, prior.get('names', {}))
    _require(set(prices) == set(rows), 'price coverage differs from directory')
    day = days[-1]
    groups = defaultdict(list)
    quotes, names, missing, traces = {}, {}, {}, {}
    # Align old points by date. Never carry through a suspension, an IPO or a
    # missed collection day. Only the bootstrap series may contain prior marks.
    positions = {d: i for i, d in enumerate(prior['days'])}
    for code, row in sorted(rows.items()):
        names[code] = row['SECURITY_NAME_ABBR']
        groups[row['BOARD_NAME']].append(code)
        value = _quote(day, row, prices[code])
        if isinstance(value, list):
            quotes[code] = value
        else:
            missing[code] = value
        old = prior['traces'].get(code)
        points = [old[positions[d]] if old and d in positions else None for d in days[:-1]]
        traces[code] = points + [quotes[code][0] if code in quotes else None]
    # A feed outage must never turn an entire market into a flat day.
    _coverage(quotes, {})
    _require(len(quotes) >= .95*len(names) and
             sum(v == PENDING for v in missing.values()) <= .005*len(names),
             'too many inactive or conflicting quotes')
    return dict(day=day, groups=dict(groups), names=names, quotes=quotes,
                days=days, traces=traces, missing=missing)


def _bootstrap():
    with gzip.open(ROOT/'kit/traces.bin') as fp:
        tape = json.load(fp)
    return {'days': tape['days'], 'traces': tape['data']}


def _seed():
    with gzip.open(ROOT/'market/seed.bin') as fp:
        return json.load(fp)


def _previous(snapshot, cutoff):
    if not snapshot:
        return None
    try:
        days = snapshot['days']
        _calendar(days)
        _require(len(days) == WINDOW and snapshot['day'] == days[-1] <= cutoff,
                 'invalid previous dates')
        quotes, missing, names = snapshot['quotes'], snapshot['missing'], snapshot['names']
        _coverage(quotes, {})
        codes = [code for members in snapshot['groups'].values() for code in members]
        _require(set(names) == set(codes) == set(snapshot['traces']) == set(quotes) | set(missing)
                 and len(names) == len(codes) and not set(quotes) & set(missing),
                 'invalid previous universe')
        for c, points in snapshot['traces'].items():
            _require(len(points) == WINDOW and all(p is None or type(p) is int and 0 < p < 10**8
                                                   for p in points), 'invalid previous trace')
            _require((c in quotes and len(quotes[c]) == 7 and points[-1] == quotes[c][0] > 0)
                     or (c in missing and points[-1] is None), 'invalid previous close')
        return snapshot
    except (KeyError, TypeError, ValueError, AttributeError, IndexError):
        logging.warning('Rejecting invalid or future market snapshot')
        return None


def refresh(old, now, indices):
    """Publish complete sessions only, bounded even on DNS stalls or slow reads."""
    local = now.astimezone(CN)
    last = local.date() if local.time() >= time(15, 10) else local.date() - timedelta(days=1)
    cutoff = last.isoformat()
    old = _previous(old, cutoff)
    if not old:
        try:
            old = _previous(_seed(), cutoff)
        except (OSError, ValueError, EOFError):
            logging.warning('Market seed unavailable')
    try:
        days = indices['days'][-WINDOW:]
        _calendar(days)
        _require(len(days) == WINDOW and days[-1] <= cutoff, 'unfinished session')
        if old:
            if old['day'] > days[-1] or (old['day'] == days[-1]
                    and PENDING not in old['missing'].values()):
                return old
            _require(all(d < days[0] or d in days for d in old['days']),
                     'missing previous trading day')
        prior = old or _bootstrap()
        reply = Queue()

        def collect():
            try:
                rows = _valuation(days[-1])
                _coverage(rows, prior.get('names', {}))
                reply.put(_join(days, rows, _prices(rows), prior))
            except Exception as error:
                reply.put(error)

        Thread(target=collect, daemon=True).start()
        batch = reply.get(timeout=BUDGET)
        if isinstance(batch, Exception):
            raise batch
        if old and old['day'] == batch['day'] and not old['quotes'].keys() <= batch['quotes'].keys():
            return old
        return batch
    except Exception as error:
        logging.warning('Market close unchanged (%s): %.120s', type(error).__name__, error)
        return old
