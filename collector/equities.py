"""Small rolling universe of independently checked unadjusted A-share daily bars.

Each row holds date, open/high/low/close in fen, then volume in individual shares.
The stable universe matches the learning catalogue. Only recent, explicitly coded
news/filings may fill the other slots. Site visitors never trigger provider calls.
"""
from datetime import time, timedelta
from decimal import Decimal
import logging
from queue import Empty, Queue
import re
from threading import Thread
from time import monotonic

from indices import CN, _calendar, _fetch

CORE = ('000665', '601111', '601857', '600519', '002594', '300750', '688981',
        '000811', '600529', '603208', '002003', '002891', '603338', '603069')
EXTRA = 10
LIMIT = 120
MINIMUM = 21
TIME_BUDGET = 38
SOURCES = (
    'https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData'
    '?symbol={}&scale=240&ma=no&datalen=125',
    'https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param={},day,,,125,',
)


def _codes(items):
    selected = dict.fromkeys(CORE)
    for kind in ('news', 'notice'):
        for item in items:
            code = item.get('code')
            if (item.get('kind') == kind and isinstance(code, str)
                    and re.fullmatch(r'(?:00[0123]|30[01]|60[0135]|68[89])[0-9]{3}', code)):
                selected[code] = None
                if len(selected) == len(CORE) + EXTRA:
                    return list(selected)
    return list(selected)


def _download(codes):
    """Bound each provider's concurrency and the total wall time, including DNS."""
    deadline = monotonic() + TIME_BUDGET
    replies = Queue()

    def worker(tasks, source, fetch=_fetch):
        while monotonic() < deadline:
            try:
                code = tasks.get_nowait()
            except Empty:
                break
            symbol = ('sh' if code.startswith('6') else 'sz') + code
            try:
                result = fetch(SOURCES[source].format(symbol))
            except Exception:
                result = None
            replies.put((code, source, result))

    for source in range(len(SOURCES)):
        tasks = Queue()
        for code in codes:
            tasks.put(code)
        for _ in range(min(len(codes), 4)):
            Thread(target=worker, args=(tasks, source), daemon=True).start()
    batches = {code: [None, None] for code in codes}
    for _ in range(len(codes) * len(SOURCES)):
        try:
            code, source, result = replies.get(timeout=max(0, deadline - monotonic()))
        except Empty:
            break
        batches[code][source] = result
    return batches


def _check(rows, cutoff):
    if not isinstance(rows, list) or not MINIMUM <= len(rows) <= LIMIT or rows[-1][0] > cutoff:
        raise ValueError('incomplete or future series')
    _calendar(r[0] for r in rows)
    for row in rows:
        day, op, hi, lo, cl, volume = row
        if not (all(type(v) is int for v in row[1:]) and 0 < volume < 10**13
                and 0 < lo <= min(op, cl) <= max(op, cl) <= hi < 10**8):
            raise ValueError('invalid daily bar ' + day)


def _units(value, scale):
    n = Decimal(str(value)) * scale
    if not n.is_finite() or not 0 < n < 10**13 or int(n) != n:
        raise ValueError('invalid precision')
    return int(n)


def _combine(code, sina, tencent, cutoff):
    symbol = ('sh' if code.startswith('6') else 'sz') + code
    if tencent['code'] != 0:
        raise ValueError('provider unavailable')
    left = [r for r in sina if r['day'] <= cutoff][-LIMIT:]
    right = [r for r in tencent['data'][symbol]['day'] if r[0] <= cutoff][-LIMIT:]
    if [r['day'] for r in left] != [q[0] for q in right]:
        raise ValueError('different trading calendars')
    # Tencent uses individual shares on STAR and rounded lots of 100 elsewhere.
    # Preserve the exact share count from Sina once both volumes reconcile.
    unit = 1 if code.startswith('68') else 100
    rows = []
    for r, q in zip(left, right):
        prices = [_units(r[k], 100) for k in ('open', 'high', 'low', 'close')]
        if prices != [_units(q[i], 100) for i in (1, 3, 4, 2)]:
            raise ValueError('different OHLC values')
        volume = _units(r['volume'], 1)
        if abs(volume - _units(q[5], unit)) > unit // 2:
            raise ValueError('different trading volumes')
        rows.append([r['day'], *prices, volume])
    _check(rows, cutoff)
    return rows


def refresh(old, now, items):
    """Verify and replace each symbol independently, retaining valid series on error."""
    now = now.astimezone(CN)
    day = now.date() if now.time() >= time(15, 10) else now.date() - timedelta(days=1)
    while day.weekday() > 4:
        day -= timedelta(days=1)
    cutoff = day.isoformat()
    result = {}
    codes = _codes(items)
    for code in codes:
        if isinstance(old, dict) and code in old:
            try:
                _check(old[code], cutoff)
                result[code] = old[code]
            except (TypeError, KeyError, IndexError, ValueError):
                continue
    # Avoid polling again over weekends or before a new daily bar can have closed.
    needed = [c for c in codes if c not in result or result[c][-1][0] < cutoff]
    if not needed:
        return result
    try:
        batches = _download(needed)
    except Exception as error:
        logging.warning('Equity download skipped (%s)', type(error).__name__)
        return result
    for code in needed:
        try:
            rows = _combine(code, *batches[code], cutoff)
            previous = result.get(code)
            if previous:
                days = {r[0] for r in rows}
                if rows[-1][0] < previous[-1][0] or len(rows) < len(previous) or any(
                        r[0] >= rows[0][0] and r[0] not in days for r in previous):
                    raise ValueError('missing a previously verified session')
            result[code] = rows
        except Exception as error:
            logging.warning('Daily bars for %s skipped (%s)', code, type(error).__name__)
    return result
