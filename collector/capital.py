"""Dated Eastmoney margin and block-trade disclosures. Retain each batch independently.
Margin fields: financing buys, repayments, balance, short shares outstanding,
short value, short sales in shares, returned shares, five-day net financing.
Block fields: day index, code, trades, shares, yuan, average and close in yuan.
"""
from collections import Counter
from datetime import datetime, time, timedelta
from decimal import Decimal
import gzip
import json
import logging
from pathlib import Path
from queue import Empty, Queue
import re
from threading import Thread
from time import monotonic
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from indices import CN, _calendar

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT/'capital/seed.bin'
API = 'https://datacenter-web.eastmoney.com/api/data/v1/get?'
MARGIN = 'RPTA_WEB_RZRQ_GGMX'
BLOCK = 'RPT_BLOCKTRADE_STA'
COLS = 'SCODE,SECNAME,MARKET,DATE,RZYE,RZMRE,RZCHE,RZJME,RQYE,RQYL,RQCHL,RQMCL,RZJME5D,SPJ,RZRQYE'
STOCK = re.compile(r'(?:00[0-3]|30[0-2]|60[0135]|688|920)\d{3}')
MARKETS = {'0':'深证', '3':'深证', '6':'沪证', '9':'北证'}
MINIMUM = {'深证':1300,'沪证':1300,'北证':220}

def _require(test, why):
    if not test:
        raise ValueError(why)

def _page(kind, days, number):
    margin = kind == MARGIN
    cond = f"(DATE='{days[-1]}')" if margin else f"(TRADE_DATE>='{days[0]}')(TRADE_DATE<='{days[-1]}')"
    query = dict(reportName=kind, columns=COLS if margin else 'ALL',
                 sortColumns='SCODE' if margin else 'TRADE_DATE,SECURITY_CODE',
                 sortTypes='1' if margin else '1,1',pageSize=500,pageNumber=number,
                 source='WEB',client='WEB',filter=cond)
    req = Request(API+urlencode(query),headers={'User-Agent':'Mozilla/5.0','Referer':'https://data.eastmoney.com/'})
    with urlopen(req,timeout=12) as f:
        raw=f.read(1100000)
    _require(len(raw)<1100000,'large page')
    result=json.loads(raw)['result']
    _require(result and result['count']>0 and result['pages']==(result['count']+499)//500<=14,'bad pagination')
    _require(len(result['data'])==min(500,result['count']-(number-1)*500),'partial page')
    return result

def _pages(kind,days,deadline):
    first=_page(kind,days,1)
    if kind==MARGIN:
        _require(first['count']>=sum(MINIMUM.values()),'partial margin session')
    rows=first['data']
    pending=Queue()
    results=Queue()
    def worker():
        while monotonic()<deadline:
            try:
                i=pending.get_nowait()
            except Empty:
                return
            try:
                results.put(_page(kind,days,i))
            except Exception as e:
                results.put(e)
                return
    for i in range(2,first['pages']+1):
        pending.put(i)
    for _ in range(min(4,first['pages']-1)):
        Thread(target=worker,daemon=True).start()
    for _ in range(first['pages']-1):
        result=results.get(timeout=max(0,deadline-monotonic()))
        if isinstance(result,Exception):
            raise result
        _require(result['count']==first['count'],'changing pagination')
        rows.extend(result['data'])
    _require(len(rows)==first['count'],'incomplete report')
    return rows

def _num(value,scale=1,negative=False):
    v=Decimal(str(value))*scale
    _require(v.is_finite() and abs(v)<10**14 and (negative or v>=0),'bad number')
    return int(v) if int(v)==v else float(v)

def _margin(day,rows,previous=None):
    output={}
    markets=Counter()
    for r in rows:
        code=r['SCODE']
        _require(r['DATE'][:10]==day,'wrong margin session')
        if not STOCK.fullmatch(code):
            continue
        venue=MARKETS[code[0]]
        _require(code not in output and r['MARKET']=='融资融券_'+venue,'duplicate or wrong venue')
        markets[venue]+=1
        values=[_num(r[k]) for k in ['RZMRE','RZCHE','RZYE','RQYL','RQYE','RQMCL','RQCHL']]
        _require(round(values[0]-values[1],2)==r['RZJME'],'net mismatch')
        _require(round(values[2]+values[4],2)==r['RZRQYE'],'balance mismatch')
        output[code]=values+[None if r['RZJME5D'] is None else _num(r['RZJME5D'],negative=True)]
    before=Counter(MARKETS[c[0]] for c in previous or {})
    for venue,minimum in MINIMUM.items():
        _require(markets[venue]>=max(minimum,before[venue]*.94),'partial margin exchange')
    return dict(marginDay=day,margin=dict(sorted(output.items())))

def _blocks(days,rows):
    result=[]
    seen=set()
    for r in rows:
        day,code=r['TRADE_DATE'][:10],r['SECURITY_CODE']
        _require(day in days,'bad block session')
        if not STOCK.fullmatch(code):
            continue
        venue='SH' if code[0]=='6' else 'BJ' if code[0]=='9' else 'SZ'
        _require((day,code) not in seen and r['SECUCODE']==code+'.'+venue,'duplicate or wrong venue')
        seen.add((day,code))
        qty,amount=_num(r['VOLUME'],10000),_num(r['DEAL_AMT'],10000)
        count,price,close=[_num(r[k]) for k in ['DEAL_NUM','AVERAGE_PRICE','CLOSE_PRICE']]
        _require(isinstance(count,int) and min(count,price,close,qty,amount)>0,'bad block amount')
        _require(abs(price/close-1-r['PREMIUM_RATIO'])<.00001,'bad premium ratio')
        _require(abs(amount/qty-price)<=.0051+1/qty,'bad average')
        result.append([days.index(day),code,count,qty,amount,price,close])
    _require(set(days)=={d for d,c in seen},'incomplete block sessions')
    return dict(day=days[-1],days=days,blocks=sorted(result))

def _update(old,days):
    deadline=monotonic()+24
    q=Queue()
    def fetch(kind):
        try:
            if kind==BLOCK:
                q.put(_blocks(days,_pages(kind,days,deadline)))
                return
            for day in reversed(days[-2:]):
                if day<=old.get('marginDay','') or monotonic()>=deadline:
                    break
                try:
                    q.put(_margin(day,_pages(kind,[day],deadline),old.get('margin')))
                    return
                except Exception as err:
                    logging.warning('Margin unchanged for %s: %.100s',day,err)
        except Exception as err:
            logging.warning('Disclosures unchanged: %.100s',err)
        q.put({})
    jobs=[kind for kind,key in [(MARGIN,'marginDay'),(BLOCK,'day')] if old.get(key,'')<days[-1]]
    result=dict(old)
    for kind in jobs:
        Thread(target=fetch,args=(kind,),daemon=True).start()
    for _ in jobs:
        try:
            result.update(q.get(timeout=max(0,deadline-monotonic())))
        except Empty:
            logging.warning('Disclosures timeout, retaining previous batch')
            break
    return result

def refresh(old,now,indices):
    local=now.astimezone(CN)
    cutoff=(local.date() if local.time()>=time(17,30) else local.date()-timedelta(days=1)).isoformat()
    def valid(x):
        return isinstance(x,dict) and x.get('blocks') and x.get('margin') and x['day']<=cutoff and x['marginDay']<=cutoff
    try:
        if not valid(old):
            old=json.loads(gzip.decompress(SEED.read_bytes()))
        if not valid(old):
            old=None
        days=indices['days'][-5:]
        _calendar(days)
        _require(len(days)==5 and days[-1]<=cutoff,'pending disclosure session')
        result=_update(old or {},days)
        return result if valid(result) else old
    except Exception as err:
        logging.warning('Capital disclosures unavailable: %.100s',err)
        return old if isinstance(old,dict) and old.get('day','9999')<=cutoff and old.get('marginDay','9999')<=cutoff else None

if __name__=='__main__':
    days=json.loads((ROOT/'data/feed.json').read_bytes())['indices']['days'][-5:]
    _calendar(days)
    _require(days[-1]<=datetime.now(CN).date().isoformat(),'future report')
    snap=_update({},days)
    _require(snap.get('margin') and snap.get('blocks'),'incomplete data')
    SEED.write_bytes(gzip.compress(json.dumps(snap,separators=(',',':'),allow_nan=False).encode(),mtime=0))
