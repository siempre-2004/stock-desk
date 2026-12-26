"""Build the 60-company, 2020Q3–2026Q3 disclosure archive (stdlib only).

Run python3 tools/build_earnings.py --cache /tmp/stockdesk-earnings.
Output per stock, in fiscal period order:
[period_end, actual_publication_day, cumulative_revenue_CNY, attributable_net_profit_CNY,
 revenue_yoy_pct, profit_yoy_pct, Eastmoney_notice_id].

Use the latest period whose actual publication day is strictly before the
signal day. A row with null values still supersedes older periods. Do not
carry an earlier value into it. These are current public data feeds, not a
historical vintage database. Matching the two feeds and excluding records
with evidence of subsequent amendments cannot rule out silent restatements.
"""
import argparse
import json
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

LAB = Path(__file__).resolve().parents[1] / 'lab'
EAST = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
LIST = 'https://np-anotice-stock.eastmoney.com/api/security/ann?'
SINA = 'https://quotes.sina.cn/cn/api/openapi.php/CompanyFinanceService.getFinanceReport2022?paperCode='
CN = timezone(timedelta(hours=8))
PERIODS = [f'{year}-{md}' for year in range(2020, 2027)
           for md in ['03-31', '06-30', '09-30', '12-31']
           if '2020-09-30' <= f'{year}-{md}' <= '2026-09-30']
FILINGS = {'03': '一季度报告全文', '06': '半年度报告全文',
           '09': '三季度报告全文', '12': '年度报告全文'}


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def load(cache, name, url):
    path = cache / ('earn' + name + '.json')
    if path.is_file():
        return json.loads(path.read_bytes(), parse_float=D)
    for attempt in range(3):
        try:
            time.sleep(0.35)
            with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as stream:
                payload = stream.read()
            data = json.loads(payload, parse_float=D)
            check(data.get('result') or data.get('data'), 'Empty data for ' + name)
            path.write_bytes(payload)
            return data
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def table(cache, i, codes, appointments):
    if appointments:
        name = 'appointments' + str(i)
        report, key = 'RPT_PUBLIC_BS_APPOIN', 'REPORT_DATE'
        fields = 'SECURITY_CODE,REPORT_DATE,ACTUAL_PUBLISH_DATE,INFO_CODE'
    else:
        name = str(i)
        report, key = 'RPT_LICO_FN_CPD', 'REPORTDATE'
        fields = ('SECURITY_CODE,REPORTDATE,NOTICE_DATE,UPDATE_DATE,EITIME,'
                  'TOTAL_OPERATE_INCOME,PARENT_NETPROFIT,YSTZ,SJLTZ')
    clause = '(SECURITY_CODE in (' + ','.join(f'"{c}"' for c in codes) + '))'
    clause += f"({key}>='2019-09-30')"
    url = EAST + urlencode(dict(reportName=report, columns=fields, sortColumns=key, sortTypes=-1,
                                pageSize=500, pageNumber=1, source='WEB', client='WEB', filter=clause))
    obj = load(cache, name, url)['result']
    check(obj['pages'] == 1 and obj['count'] == len(obj['data']), 'Pagination required')
    out = {}
    for row in obj['data']:
        k = row['SECURITY_CODE'], row[key][:10]
        if k[1] in PERIODS:
            check(k[0] in codes and k not in out, f'Duplicate or unexpected filing {k}')
            out[k] = row
    check(len(out) == len(PERIODS) * len(codes), f'Incomplete coverage for {codes}')
    return out


def original_id(cache, code, period, day, art):
    # The publication calendar sometimes links to a later restatement.
    stamp = day.replace('-', '')
    check(re.fullmatch(r'AN\d{18}', art), 'Malformed notice ID')
    if art[2:10] <= stamp:
        return art
    url = LIST + urlencode(dict(sr=-1, page_size=100, page_index=1, ann_type='A', stock_list=code, f_node=1))
    items = load(cache, '-orig' + code, url)['data']['list']
    matches = [row['art_code'] for row in items
               if row['notice_date'][:10] == day and code in [x['stock_code'] for x in row['codes']]
               and FILINGS[period[5:7]] in [x['column_name'] for x in row['columns']]
               and re.fullmatch(r'AN\d{18}', row['art_code'])]
    check(len(matches) == 1, f'No unique original report {code} {period}')
    return matches[0]


def ratio(east, sina):
    # Both series must agree within 0.01 percentage point. Sina stores a fraction.
    if east is None or sina in (None, '') or abs(D(east) - D(sina) * 100) > D('0.01'):
        return None
    return float(D(east).quantize(D('.01'), rounding=ROUND_HALF_UP))


def factors(raw, statement, day, changed, excluded):
    # The Eastmoney UPDATE_DATE can be a later vendor refresh. Use actual
    # publication, entry times, source flags and independent value matching.
    entered = raw['EITIME'][:10]
    updated = datetime.fromtimestamp(statement['update_time'], CN).date().isoformat()
    values = {row['item_field']: row for row in statement['data']}
    reason = None
    if changed or statement['data_source'] != '定期报告':
        reason = 'amendment or non-standard source'
    elif day != raw['NOTICE_DATE'][:10]:
        reason = 'publication dates differ'
    elif entered > day or updated > day:
        reason = 'late timestamp'
    elif statement['rCurrency'] != 'CNY' or statement['rType'] != '合并期末':
        reason = 'incompatible statement'
    else:
        for east, sina in [('TOTAL_OPERATE_INCOME', 'BIZTOTINCO'), ('PARENT_NETPROFIT', 'PARENETP')]:
            v = values.get(sina, {}).get('item_value')
            if raw[east] is None or v in (None, '') or D(raw[east]) != D(v):
                reason = 'amount mismatch'
                break
    if reason:
        excluded[reason] += 1
        return [None] * 4
    return [float(raw['TOTAL_OPERATE_INCOME']), float(raw['PARENT_NETPROFIT']),
            ratio(raw['YSTZ'], values['BIZTOTINCO']['item_tongbi']),
            ratio(raw['SJLTZ'], values['PARENETP']['item_tongbi'])]


def build(cache):
    groups = list(json.loads((LAB / 'universe.json').read_bytes()).values())
    codes = sorted(c for group in groups for c in group)
    check(len(codes) == len(set(codes)) == 60, 'Unexpected universe')

    def statements(code):
        symbol = ('sh' if code.startswith('6') else 'sz') + code
        url = SINA + symbol + '&source=lrb&type=0&page=1&num=30'
        return load(cache, 'S' + code, url)['result']['data']['report_list']

    with ThreadPoolExecutor(4) as pool:
        def pull(flag):
            out = {}
            for rows in pool.map(lambda pair: table(cache, *pair, flag), enumerate(groups)):
                out.update(rows)
            return out

        earnings, calendar = pull(False), pull(True)
        data = dict(zip(codes, pool.map(statements, codes)))
    excluded, out, ids = Counter(), {}, set()
    for code in codes:
        out[code] = []
        for period in PERIODS:
            source = earnings[code, period]
            info = calendar[code, period]
            day = info['ACTUAL_PUBLISH_DATE'][:10]
            delay = (date.fromisoformat(day) - date.fromisoformat(period)).days
            check(0 < delay <= 125 and day <= '2026-12-25', f'Invalid date {day}')
            art = original_id(cache, code, period, day, info['INFO_CODE'])
            check(art not in ids, 'Duplicate notice ' + art)
            ids.add(art)
            report = data[code][period.replace('-', '')]
            values = factors(source, report, day, info['INFO_CODE'][2:10] > day.replace('-', ''), excluded)
            out[code].append([period, day, *values, art])
    print('Disclosures', len(ids), 'excluded', dict(excluded))
    print('Verified observations per column', [sum(r[i] is not None for rows in out.values() for r in rows)
                                               for i in range(2, 6)])
    return json.dumps(out, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=LAB / 'earnings.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    text = build(args.cache)
    if args.check:
        check(args.output.read_text(encoding='utf8') == text, 'Archive differs')
    else:
        args.output.write_text(text, encoding='utf8')
