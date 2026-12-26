"""Eastmoney 2016-25 annual accounts for the Stock Desk company browser.
Run with --cache /tmp/desk-statements. A snapshot with possible restatements,
deliberately isolated from the as-of data for lab/factors.js.
"""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
import math
from pathlib import Path
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'market'
CODES = set(sum(json.loads((ROOT/'kit/sectors.json').read_bytes()).values(), []))
API = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
TABLES = [
    ('RPT_LICO_FN_CPD', 'REPORTDATE', 'TOTAL_OPERATE_INCOME,PARENT_NETPROFIT,WEIGHTAVG_ROE,YSTZ,XSMLL'),
    ('RPT_DMSK_FN_BALANCE', 'REPORT_DATE', 'TOTAL_ASSETS,TOTAL_LIABILITIES'),
    ('RPT_DMSK_FN_CASHFLOW', 'REPORT_DATE', 'NETCASH_OPERATE')
]

def get(cache, year, index):
    report, key, measures = TABLES[index]
    period = str(year)+'-12-31'
    clause = f"({key}='{period}')(SECURITY_TYPE_CODE=\"058001001\")"
    query = dict(reportName=report,columns=f'SECURITY_CODE,ORG_CODE,{key},NOTICE_DATE,'+measures,
                 sortColumns='SECURITY_CODE',sortTypes=1,pageSize=500,pageNumber=1,
                 source='WEB',client='WEB',filter=clause)
    def page(i):
        query["pageNumber"]=i
        target = cache/f'{report}-{year}-{i}.json'
        for attempt in range(3):
            try:
                if not target.is_file():
                    time.sleep(.45)
                    req = Request(API+urlencode(query),headers={'User-Agent':'Mozilla/5.0','Referer':'https://data.eastmoney.com/'})
                    raw = urlopen(req,timeout=45).read()
                else:
                    raw = target.read_bytes()
                block = json.loads(raw)['result']
                rows = block['data']
                if block['count']<2500 or not rows or block['pages']!=(block['count']+499)//500:
                    raise ValueError(f'Incomplete {target} {len(rows)}')
                if not target.exists():
                    target.write_bytes(raw)
                return block
            except (OSError, ValueError, TypeError, KeyError):
                if attempt==2:
                    raise
                time.sleep(1+attempt)
    first=page(1)
    rows=first["data"]
    for i in range(2,first["pages"]+1):
        rows.extend(page(i)["data"])
    if len(rows)!=first["count"]:
        raise ValueError("Partial pages")
    lookup={}
    for r in rows:
        c=r['SECURITY_CODE']
        if c not in CODES:
            continue
        if r[key][:10]!=period or not r['ORG_CODE'] or c in lookup:
            raise ValueError((report,year,c,'invalid key'))
        if (r['NOTICE_DATE'] or '9999')[:10]<='2026-12-25':
            lookup[c]=r
    return lookup

def numeric(v, places=2):
    if v is None:
        return None
    if not math.isfinite(v):
        raise ValueError('Non-finite data')
    return round(v,places)

def money(v):
    return round(v/10000) if v is not None and math.isfinite(v) else None

def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    orgs={}
    with ThreadPoolExecutor(3) as pool:
        for y in range(2025,2015,-1):
            income,balance,cash=pool.map(lambda i:get(cache,y,i), range(3))
            annual={}
            for c,r in sorted(income.items()):
                org=orgs.setdefault(c,r['ORG_CODE'])
                if org!=r['ORG_CODE'] or r['TOTAL_OPERATE_INCOME'] is None:
                    continue
                b=balance.get(c,{})
                flow=cash.get(c,{})
                if b.get('ORG_CODE')!=org:
                    b={}
                if flow.get('ORG_CODE')!=org:
                    flow={}
                assets,liabs=b.get('TOTAL_ASSETS'),b.get('TOTAL_LIABILITIES')
                debt=100*liabs/assets if assets and assets>0 and liabs is not None else None
                annual[c]=[money(r['TOTAL_OPERATE_INCOME']),money(r['PARENT_NETPROFIT']),
                           money(flow.get('NETCASH_OPERATE')),numeric(r['WEIGHTAVG_ROE']),numeric(debt),
                           numeric(r['YSTZ']),numeric(r['XSMLL']),money(assets),money(liabs)]
            print(y,len(annual),[sum(r[j]!=None for r in annual.values()) for j in range(9)],annual.get('000665'),flush=True)
            if len(annual)<2200 or sum(bool(r[7]) for r in annual.values())<.89*len(annual):
                raise ValueError('Statement coverage dropped')
            text=json.dumps(annual,allow_nan=False,separators=(',',':')).encode()
            (OUT/f'{y}.bin').write_bytes(gzip.compress(text,mtime=0))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,required=True)
    build(parser.parse_args().cache)
