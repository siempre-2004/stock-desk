"""Reproduce the curated, unadjusted A-share snapshots with two independent feeds.
Run from the repo root. Add --write to replace the file after all checks pass.
"""
from datetime import date
from decimal import Decimal
import argparse
from concurrent.futures import ThreadPoolExecutor
import time
import json
from pathlib import Path
from urllib.request import urlopen, Request

OUTPUT=Path(__file__).resolve().parents[1]/'learn'/'history.json'
# name, ticker, Tencent request interval, lesson interval, first exercise, count
CASES=[
    ('贵州茅台','sh600519','2024-06-21','2024-11-19','2024-06-21','2024-10-25','2024-09-25',84),
    ('比亚迪','sz002594','2024-08-01','2025-04-30','2024-09-10','2025-03-05','2025-02-06',113),
    ('宁德时代','sz300750','2024-09-10','2025-04-29','2025-01-24','2025-04-15','2025-03-17',51),
    ('中芯国际','sh688981','2024-07-01','2025-05-30','2024-11-25','2025-04-30','2025-04-07',105),
    ('湖北广电', 'sz000665', '2024-08-20', '2026-12-25', '2024-08-20', '2026-12-25', '2025-03-13', 570),
    ('湖北广电', 'sz000665', '2021-09-23', '2022-07-25', '2021-09-23', '2022-07-25', '2022-01-21', 201),
    ('中国石油', 'sh601857', '2025-01-02', '2025-08-29', '2025-02-05', '2025-06-24', '2025-05-06', 95),
    ('中国国航', 'sh601111', '2025-01-02', '2025-08-29', '2025-02-05', '2025-06-24', '2025-05-06', 95),
    ('冰轮环境', 'sz000811', '2024-09-01', '2025-05-30', '2024-09-02', '2024-12-24', '2024-11-12', 75),
    ('山东药玻', 'sh600529', '2024-09-01', '2025-05-30', '2024-10-14', '2025-02-11', '2024-12-20', 80),
    ('江山欧派', 'sh603208', '2024-09-01', '2025-05-30', '2024-10-21', '2025-03-05', '2025-01-14', 91),
    ('伟星股份', 'sz002003', '2024-09-01', '2025-05-30', '2024-11-15', '2025-04-01', '2025-02-18', 91),
    ('中宠股份', 'sz002891', '2024-09-01', '2025-05-30', '2024-11-26', '2025-04-08', '2025-02-24', 88),
    ('浙江鼎力', 'sh603338', '2024-09-01', '2025-05-30', '2025-01-02', '2025-05-22', '2025-04-07', 91),
    ('海汽集团', 'sh603069', '2024-09-01', '2025-05-30', '2025-01-02', '2025-05-22', '2025-04-07', 91),
]

def get(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=25) as response:
                result=json.load(response)
                if not result: raise ValueError('Empty data response')
                return result
        except (ValueError,OSError):
            if attempt==2: raise
            time.sleep(2**attempt)

def require(condition,message):
    if not condition: raise ValueError(message)

def fen(value):
    pennies=Decimal(value)*100
    require(pennies==int(pennies) and pennies>0,'Price precision mismatch')
    return int(pennies)

def check(case):
    name,sym,begin,end,first,last,anchor,number=case
    # Split long histories at year boundaries to stay within the provider's limit.
    spans=[(begin,end)] if number<=300 else [
        ('2024-08-20','2024-12-31'),('2025-01-02','2025-12-31'),('2026-01-05','2026-12-25')
    ]
    # Sina returns shares. Tencent returns lots on these main/ChiNext tickers,
    # and shares on the selected STAR ticker. Fail if that contract changes.
    span=min(1500,max(720,(date.today()-date.fromisoformat(first)).days+30))
    ref=f'https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol={sym}&scale=240&ma=no&datalen={span}'
    sina=[r for r in get(ref) if first<=r['day']<=last]
    qq=[]
    for left,right in spans:
        url=f'https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param={sym},day,{left},{right},300,'
        qq.extend(r for r in get(url)['data'][sym]['day'] if first<=r[0]<=last)
    dates=[d['day'] for d in sina]
    require(dates==sorted(set(dates))==[r[0] for r in qq] and len(qq)==number and anchor in dates, sym+' dates')
    rows=[]
    for q,r in zip(qq,sina):
        d=r['day']
        op,hi,lo,cl=(fen(r[k]) for k in ('open','high','low','close'))
        require([op,hi,lo,cl]==[fen(q[i]) for i in [1,3,4,2]],sym+d+' OHLC')
        vol=int(r['volume'])
        unit=1 if sym=='sh688981' else 100
        require(abs(vol-Decimal(q[5])*unit)<unit,sym+d+' volume')
        require(0<lo<=min(op,cl)<=max(op,cl)<=hi and vol>0,sym+d)
        rows.append([d,op,hi,lo,cl,vol])
    print(name,first,last,len(rows),'verified')
    return dict(name=name,symbol=sym,anchor=anchor,rows=rows)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--write',action='store_true')
    write=parser.parse_args().write
    with ThreadPoolExecutor(max_workers=3) as pool:
        results=list(pool.map(check,CASES))
    if write:
        OUTPUT.write_text('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in results)+'\n]\n',encoding='utf-8')
    else:
        require(json.loads(OUTPUT.read_text(encoding='utf-8'))==results,'Snapshot mismatch')

if __name__=='__main__': main()
