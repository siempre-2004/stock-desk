"""Stand-alone historical study audit. No website code is imported or executed."""
import bisect, gzip, json, statistics
from pathlib import Path
from collections import Counter, defaultdict
from datetime import date
from dataclasses import dataclass

root=Path(__file__).resolve().parents[1]/"lab"
read=lambda file:json.loads((root/file).read_bytes())
index=read("data/index.json")
days=index['days']
assert days==sorted(set(days)) and days[-1]==index['end']
assert all(date.fromisoformat(d).weekday()<5 for d in days)
stock=index['stocks']
bars={}
for i,sector in enumerate(index['sectors']):
    with gzip.open(root/'data'/f'bars{i}.bin') as f:
        data=json.load(f)
    for code,rows in data.items():
        assert code not in bars and stock[code]['sector']==sector and len(rows)==stock[code]['count']
        assert [r[0] for r in rows]==sorted(set(r[0] for r in rows))
        assert all(d in days and 0<lo<=min(o,c)<=max(o,c)<=hi and vol>0 and flag in ([],[1]) for d,o,hi,lo,c,vol,*flag in rows)
        bars[code]={r[0]:r for r in rows}
assert len(bars)==60 and set(bars)==set(stock)
events=[e for fn in ['fed.json','oil.json'] for e in read(fn) if e['signal'] in (1,-1)]
events.sort(key=lambda e: (e["date"],e['group']!='fed'))
assert len(set((e['group'],e['date']) for e in events))==len(events)
assert all(index['start']<=e['date']<=index['end'] for e in events)
direction=lambda z:(z>0)-(z<0)
@dataclass
class Row:
    dt:str
    base:str
    group:str
    code:str
    outcome:int
    scores:tuple

def calculate(window=5,delay_filter=False,prioritize_overlap=False):
    prev={}
    excluded=Counter()
    scored=[]
    for e in events:
        stamp=e['date']
        i=bisect.bisect_right(days,stamp)
        subset=days[i-19:i+window+1]
        for code,price in bars.items():
            sector=stock[code]['sector']
            if e['group']=='oil' and sector not in {'油气与油服','航空运输'}:continue
            if len(subset)!=20+window:
                excluded['missing_calendar']+=1
                continue
            if prioritize_overlap and i-prev.get(code,-100)<window:
                excluded['overlap']+=1
                continue
            if not all(d in price for d in subset[:20]):
                excluded['no_time0']+=1
                continue
            if any(len(price[d])>6 for d in subset[:20]):
                excluded['ex_time0']+=1
                continue
            # Forward conditions are deferred in sensitivity analysis.
            def forward_missing():
                if not all(d in price for d in subset[20:]):
                    excluded['no_outcome']+=1
                    return True
                if any(len(price[d])>6 for d in subset[20:]):
                    excluded['ex_outcome']+=1
                    return True
                return False
            if not delay_filter and forward_missing():continue
            if i-prev.get(code,-100)<window:
                excluded['overlap']+=1
                continue
            c=[price[d][4] for d in subset[:20]]
            trend=direction(c[-1]-c[-6])
            if not trend:
                excluded['neutral_momentum']+=1
                continue
            prev[code]=i
            if delay_filter and forward_missing():continue
            avg=direction(20*c[-1]-sum(c))
            event=e['signal']*(-1 if e['group']=='oil' and sector=='航空运输' else 1)
            rule=direction(trend+avg+event) or trend
            actual=direction(price[subset[-1]][4]-c[-1])
            values=tuple(1 if actual==v else 0 for v in (trend,event,rule,1,-1))
            scored.append(Row(stamp,days[i],e['group'],code,actual,values))
    return scored,excluded

def metrics(sample):
    groups=defaultdict(list)
    for r in sample:groups[(r.group,r.dt)].append(r.scores)
    hits=tuple(map(sum,zip(*(r.scores for r in sample))))
    eq=tuple(statistics.mean(statistics.mean(row[j] for row in rows) for rows in groups.values()) for j in range(5)) if groups else ()
    return len(sample),hits,len(groups),eq

def summarize(rows):
    labels=('K','event','combined','always_up','always_down')
    print('Column order',*labels)
    for label,test in [('all',lambda r:True),('24+',lambda r:r.dt>='2024'),('21-23',lambda r:r.dt<'2024')]+[(k,lambda r,k=k:r.group==k) for k in ('oil','fed')]+[(str(y),lambda r,y=y:r.dt.startswith(str(y))) for y in range(2021,2027)]:
        selected=[r for r in rows if test(r)]
        n,h,e,rates=metrics(selected)
        print(label,n,'flat',sum(not r.outcome for r in selected),'hits',h,'weighted',tuple(round(100*x/n,3) for x in h),'event count',e,'equal-event %',tuple(round(100*w,3) for w in rates))
    print('Unused events',[(e['group'],e['date']) for e in events if not any(e['group']==s.group and e['date']==s.dt for s in rows)])

if __name__=='__main__':
    print('bars',sum(map(len,bars.values())),'events',Counter(e['group']for e in events),'start-end',days[0],days[-1])
    rows,skip=calculate()
    print('Excluded',skip)
    summarize(rows)
    for mode in [{'delay_filter':True},{'prioritize_overlap':True}]:
        alt,skip=calculate(**mode)
        print('Alternative',mode,metrics(alt)[:3],skip,'same?',rows==alt)
    print('Signal/base year crossings',[(r.dt,r.base) for r in rows if r.dt[:4]!=r.base[:4]][:5])
    print('Identical cohort dates',set((a['date'],b['date']) for a in events for b in events if a['group']=='oil' and b['group']=='fed' and a['date']==b['date']))
