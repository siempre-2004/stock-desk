"""Publish three aligned A-share index closes, or retain the last verified batch."""
from datetime import date, time, timedelta
from decimal import Decimal
import json
import logging
from queue import Queue
from threading import Thread
from time import monotonic
from urllib.request import urlopen
from zoneinfo import ZoneInfo

CN = ZoneInfo('Asia/Shanghai')
SYMBOLS = ('sh000001', 'sz399001', 'sz399006')
SINA = ('https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData'
        '?symbol={}&scale=240&ma=no&datalen=35')
TENCENT = 'https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param={},day,,,35,'
LIMIT = 31
MINIMUM = 21
TIME_BUDGET = 14


def _fetch(url):
    with urlopen(url, timeout=9) as response:
        raw = response.read(65537)
    if len(raw) > 65536:
        raise ValueError('oversized index response')
    return json.loads(raw)


def _download():
    # Bound even DNS delays or a stalled read. Workers never write to the snapshot.
    replies = Queue()
    deadline = monotonic() + TIME_BUDGET

    def request(url, fetch=_fetch):
        try:
            replies.put((url, fetch(url)))
        except Exception as error:
            replies.put((url, error))

    urls = [provider.format(symbol) for symbol in SYMBOLS for provider in (SINA, TENCENT)]
    for url in urls:
        Thread(target=request, args=(url,), daemon=True).start()
    batch = {}
    for _ in urls:
        url, data = replies.get(timeout=max(0, deadline - monotonic()))
        if isinstance(data, Exception):
            raise data
        batch[url] = data
    return batch


def _number(value):
    point = Decimal(str(value))
    if not point.is_finite() or not 0 < point < 1_000_000:
        raise ValueError('invalid close')
    return point


def _calendar(days):
    previous = None
    for stamp in days:
        day = date.fromisoformat(stamp)
        if stamp != day.isoformat() or day.weekday() >= 5 or (previous and day <= previous):
            raise ValueError('invalid trading date sequence')
        previous = day


def _series(pairs, cutoff):
    # Discard the unfinished session before validating its prices.
    rows = [(day, value) for day, value in pairs if day <= cutoff]
    _calendar(day for day, _ in rows)
    if len(rows) < MINIMUM:
        raise ValueError('insufficient trading sessions')
    return {day: _number(value) for day, value in rows[-LIMIT:]}


def _combine(batch, cutoff):
    result = {'days': [], 'closes': {}}
    for symbol in SYMBOLS:
        left = batch[SINA.format(symbol)]
        right = batch[TENCENT.format(symbol)]
        if right['code'] != 0:
            raise ValueError('Tencent unavailable')
        a = _series(((r['day'], r['close']) for r in left), cutoff)
        b = _series(((r[0], r[2]) for r in right['data'][symbol]['day']), cutoff)
        # Compare actual sequences, not their intersection. Never silently skip a date.
        if list(a) != list(b) or (result['days'] and result['days'] != list(a)):
            raise ValueError('different trading calendars')
        result['days'] = list(a)
        prices = []
        for day in a:
            # Tencent publishes hundredths and Sina thousandths. At exactly
            # half a hundredth, either adjacent two-decimal close is possible.
            point = b[day].quantize(Decimal('0.01'))
            if abs(a[day] - point) > Decimal('0.005') or b[day] != point:
                raise ValueError('inconsistent index close')
            prices.append(float(point))
        result['closes'][symbol] = prices
    return result


def _previous(old, cutoff):
    try:
        days = old['days']
        if not isinstance(days, list) or not MINIMUM <= len(days) <= LIMIT or days[-1] > cutoff:
            return None
        _calendar(days)
        for symbol in SYMBOLS:
            values = old['closes'][symbol]
            if not isinstance(values, list) or len(values) != len(days):
                return None
            if any(type(n) not in (int, float) or not 0 < n < 1_000_000 for n in values):
                return None
        return old
    except (TypeError, KeyError, ValueError):
        return None


def refresh(old, now):
    """Return a single verified snapshot. Network or format errors never block news."""
    now = now.astimezone(CN)
    # Wait ten minutes after the normal 15:00 close for the daily bars to settle.
    latest = now.date() if now.time() >= time(15, 10) else now.date() - timedelta(days=1)
    cutoff = latest.isoformat()
    prior = _previous(old, cutoff)
    try:
        current = _combine(_download(), cutoff)
        if prior:
            days = current['days']
            if days[-1] < prior['days'][-1]:
                raise ValueError('stale index batch')
            if any(day >= days[0] and day not in days for day in prior['days']):
                raise ValueError('missing a previously verified session')
            if days[-1] == prior['days'][-1] and len(days) < len(prior['days']):
                return prior
        return current
    except Exception as error:
        logging.warning('Index refresh skipped (%s), keeping prior snapshot if available',
                        type(error).__name__)
        return prior
