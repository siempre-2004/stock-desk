"""Rebuild the historical price panels. Run from repo root with --cache /tmp/stocks.
Dates, OHLC and volumes are checked against two feeds. Preserve ex-date markers.
"""
from datetime import date
from decimal import Decimal
import json, gzip, time, argparse, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen

ROOT=Path(__file__).resolve().parents[1]
LAB=ROOT/'lab'
GROUPS=json.loads((LAB/'universe.json').read_text())
NAMES=json.loads((ROOT/'learn/names.json').read_text())
TICKERS=[code for codes in GROUPS.values() for code in codes]
START='2020-11-01'
END='2026-12-25'
SINA='https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol={}&scale=240&ma=no&datalen=1800'
QQ='https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param={},day,'+START+','+END+',1600,'

def get(cache,code,kind):
    path=cache/(code+'_'+kind+'.json')
    if path.is_file():
        return json.loads(path.read_bytes())
    sym=('sh' if code.startswith('6') else 'sz')+code
    endpoint=(SINA if kind=='sina' else QQ).format(sym)
    for attempt in range(3):
        try:
            time.sleep(.24)
            with urlopen(Request(endpoint,headers={'User-Agent':'Mozilla/5.0'}),timeout=30) as r:
                raw=json.load(r)
            rows=raw if kind=='sina' else raw['data'][sym]['day']
            if len(rows)<1300: raise ValueError('Incomplete series '+str(len(rows)))
            path.write_text(json.dumps(rows,ensure_ascii=False))
            return rows
        except Exception:
            if attempt==2:raise
            time.sleep(2**attempt)

def fetch(cache):
    def one(c):
        try:
            a=get(cache,c,'sina')
            b=get(cache,c,'qq')
            print(c,len(a),len(b),flush=True)
        except Exception as e:
            print(c,'ERROR',e,flush=True)
    with ThreadPoolExecutor(5) as pool:list(pool.map(one,TICKERS))


def require(test,reason):
    if not test:raise ValueError(reason)


def scaled(value):
    d=Decimal(str(value))*100
    require(d>0 and int(d)==d, 'Unexpected price '+str(value))
    return int(d)


def verify(cache,code):
    sina=[r for r in get(cache,code,'sina') if START<=r['day']<=END]
    qq=[r for r in get(cache,code,'qq') if START<=r[0]<=END]
    days=[r['day'] for r in sina]
    require(days==sorted(set(days))==[q[0] for q in qq],code+' calendars differ')
    require(days[0]<='2020-12-01' and days[-1]==END,code+' missing coverage')
    rows=[]
    unit=1 if code.startswith('68') else 100
    for r,q in zip(sina,qq):
        d=r['day']
        require(date.fromisoformat(d).weekday()<5,code+' invalid date '+d)
        price=[scaled(r[k]) for k in ('open','high','low','close')]
        require(price==[scaled(q[i]) for i in (1,3,4,2)],code+' OHLC differs '+d)
        op,hi,lo,cl=price
        require(0<lo<=min(op,cl)<=max(op,cl)<=hi,code+' candle '+d)
        vol=int(r['volume'])
        require(vol>0 and abs(vol-Decimal(q[5])*unit)<unit,code+' volume '+d+' '+str(vol)+' '+q[5])
        row=[d,*price,vol]
        if len(q)>6:
            require(isinstance(q[6],dict),code+' missing action type '+d)
            row.append(1)
        rows.append(row)
    return rows


def pack(cache,out):
    stocks={};calendar=set();blocks=[]
    require(len(TICKERS)==len(set(TICKERS)), 'Duplicate ticker')
    for i,(category,codes) in enumerate(GROUPS.items()):
        group={}
        for code in codes:
            rows=verify(cache,code)
            calendar.update(r[0] for r in rows)
            stocks[code]={'name':NAMES[code],'sector':category,'count':len(rows)}
            group[code]=rows
        blocks.append(group)
    cal=sorted(calendar)
    for i,group in enumerate(blocks):
        for rows in group.values():
            for j,row in enumerate(rows[1:],1):
                if abs(row[4]/rows[j-1][4]-1)>.22 and len(row)==6:
                    print('Review move',list(group.keys()),row)
    out.mkdir(exist_ok=True,parents=True)
    for i,group in enumerate(blocks):
        raw=json.dumps(group,ensure_ascii=False,separators=(',',':')).encode()
        (out/f'bars{i}.bin').write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    meta={'start':'2021-01-01','end':END,'days':cal,'stocks':stocks,'sectors':list(GROUPS)}
    (out/'index.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':'))+chr(10))
    print('Days',len(cal), 'Stocks',len(stocks),'Bars',sum(s['count'] for s in stocks.values()),
          '2021 onwards',sum(r[0]>='2021-01-01' for g in blocks for v in g.values() for r in v),
          'Action flags',sum(len(r)>6 for g in blocks for v in g.values() for r in v))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,required=True)
    p.add_argument('--output',type=Path,default=LAB/'data')
    args=p.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    fetch(args.cache)
    pack(args.cache,args.output)
