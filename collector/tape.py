"""Five dated sessions of Eastmoney's A-share trading disclosures.

Run python3 collector/tape.py to rebuild the bundled fallback against the
index calendar in data/feed.json. Rows are disclosure reasons, not trades.
"""
from datetime import datetime, time, timedelta
from decimal import Decimal
import json
import logging
from pathlib import Path
from queue import Queue
import re
from threading import Thread
from time import monotonic
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from indices import CN, _calendar

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / 'tape/seed.json'
API = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
DETAIL = 'RPT_DAILYBILLBOARD_DETAILSNEW'
INST = 'RPT_ORGANIZATION_TRADE_DETAILS'


def _check(test, message):
    if not test:
        raise ValueError(message)


def _fetch(report, days):
    clause = f"(TRADE_DATE>='{days[0]}')(TRADE_DATE<='{days[-1]}')"
    if report == DETAIL:
        clause += '(SECURITY_TYPE_CODE="058001001")'
    query = dict(reportName=report, columns='ALL', pageSize=500, pageNumber=1,
                 sortColumns='TRADE_DATE,SECURITY_CODE', sortTypes='-1,1',
                 source='WEB', client='WEB', filter=clause)
    output = []
    count = None
    for number in range(1, 9):
        query['pageNumber'] = number
        req = Request(API + urlencode(query), headers={'User-Agent': 'Mozilla/5.0',
                       'Referer': 'https://data.eastmoney.com/stock/tradedetail.html'})
        with urlopen(req, timeout=12) as response:
            raw = response.read(1500001)
        _check(len(raw) <= 1500000, 'oversize page')
        page = json.loads(raw)['result']
        if count is None:
            count = page['count']
        _check(page['count'] == count and page['pages'] == (count + 499)//500,
               'pagination changed')
        output.extend(page['data'])
        if number == page['pages']:
            break
    _check(count and len(output) == count, 'incomplete report')
    return output


def _amt(value):
    if value is None:
        return None
    x = Decimal(str(value))
    _check(x.is_finite() and abs(x) < 10**13, 'bad amount')
    return int(round(x * 100))


def _amounts(row, fields):
    buy, sell, net = (_amt(row[k]) for k in fields)
    for x in (buy, sell):
        _check(x is None or x >= 0, 'negative turnover')
    # One-sided disclosures and unmatched totals must not enter net rankings.
    if None in (buy, sell, net) or buy - sell != net:
        net = None
    return [x/100 if x is not None else None for x in (buy, sell, net)]


def _key(r):
    return (r['TRADE_DATE'][:10], r['SECUCODE'], r['EXPLANATION'])


def _assemble(days, details, inst):
    _calendar(days)
    lookup = {}
    for r in inst:
        key = _key(r)
        _check(key not in lookup, 'duplicate institution row')
        lookup[key] = r
    rows, seen, ids = [], set(), set()
    for r in details:
        key = _key(r)
        day, sec, reason = key
        name, code = r['SECURITY_NAME_ABBR'], r['SECURITY_CODE']
        _check(day in days and r['SECURITY_TYPE_CODE'] == '058001001', 'wrong date or instrument')
        _check(re.fullmatch(r'(?:[036]\d{5}|920\d{3})', code), 'bad A-share code')
        venue = 'SH' if code.startswith('6') else 'BJ' if code.startswith('9') else 'SZ'
        _check(sec == code+'.'+venue and name and reason, 'bad disclosure key')
        _check(key not in seen and r['TRADE_ID'] not in ids, 'repeated source row')
        seen.add(key)
        ids.add(r['TRADE_ID'])
        buy, sell, net = _amounts(r, ['BILLBOARD_BUY_AMT','BILLBOARD_SELL_AMT','BILLBOARD_NET_AMT'])
        row = dict(day=day, code=code, name=name, reason=reason,
                   buy=buy, sell=sell, net=net)
        if key in lookup:
            info = lookup[key]
            _check(info['SECURITY_CODE'] == code and info['SECURITY_NAME_ABBR'] == name,
                   'mismatched institution record')
            row['inst'] = _amounts(info, ['BUY_AMT','SELL_AMT','NET_BUY_AMT'])
        rows.append(row)
    _check(set(days) == {r['day'] for r in rows}, 'incomplete sessions')
    _check(set(days) == {r['day'] for r in rows if 'inst' in r}, 'incomplete institution sessions')
    rows.sort(key=lambda r: (r['day'], r['code'], r['reason']))
    return dict(day=days[-1], days=days, rows=rows)


def _collect(days):
    replies = Queue()
    deadline = monotonic() + 24

    def job(report):
        try:
            replies.put((report, _fetch(report, days)))
        except Exception as error:
            replies.put((report, error))

    for report in [DETAIL, INST]:
        Thread(target=job, args=(report,), daemon=True).start()
    reports = {}
    for _ in range(2):
        report, rows = replies.get(timeout=max(0, deadline-monotonic()))
        if isinstance(rows, Exception):
            raise rows
        reports[report] = rows
    return _assemble(days, reports[DETAIL], reports[INST])


def refresh(old, now, indices):
    local = now.astimezone(CN)
    latest = local.date() if local.time() >= time(17, 30) else local.date() - timedelta(days=1)
    if not old:
        try:
            old = json.loads(SEED.read_bytes())
        except (ValueError, OSError):
            old = None
    if old and not (isinstance(old, dict) and old.get('rows')
                    and '2000-01-01' < str(old.get('day')) <= latest.isoformat()):
        old = None
    try:
        days = indices['days'][-5:]
        _calendar(days)
        _check(len(days) == 5 and days[-1] <= latest.isoformat(), 'pending disclosure window')
        if old and old['day'] >= days[-1]:
            return old
        return _collect(days)
    except Exception as error:
        logging.warning('Trading disclosures unchanged (%s): %.120s', type(error).__name__, error)
        return old


if __name__ == '__main__':
    calendar = json.loads((ROOT/'data/feed.json').read_bytes())['indices']['days'][-5:]
    _check(len(calendar) == 5 and calendar[-1] <= datetime.now(CN).date().isoformat(), 'bad dates')
    snapshot = _collect(calendar)
    SEED.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(',', ':'), allow_nan=False),
                    encoding='utf-8')
    print(snapshot['day'], len(snapshot['rows']), SEED.stat().st_size)
