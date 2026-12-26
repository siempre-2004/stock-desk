"""Build the rolling public digest. Never replace a good snapshot with an empty run."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, date, timedelta
from html import unescape
import json
import logging
from statistics import median
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
from sectors import classify

CN = ZoneInfo('Asia/Shanghai')
FILE = Path(__file__).resolve().parents[1] / 'data' / 'feed.json'
LIMITS = {'news': 200, 'policy': 110, 'notice': 600, 'world': 175}
DAYS = 14


def clean(text, maximum):
    if not isinstance(text, str):
        return ''
    text = re.sub(r'[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]', ' ', unescape(text))
    text = re.sub(r'\s+', ' ', text).strip()
    if not text or len(text) > maximum or re.search(r'<\s*/?[a-zA-Z][^>]*>', text):
        return ''
    return text


def normalize(row, kind, today, days=DAYS):
    if not isinstance(row, dict) or kind not in LIMITS:
        return None
    try:
        day = date.fromisoformat(row['date'])
        link = row['url'].strip()
        url = urlsplit(link)
        if not (0 <= (today-day).days < days and url.scheme in ('http','https')
                and url.hostname and '.' in url.hostname and not url.username
                and not url.password and len(link) < 1500 and not re.search(r'[\s<>\\]',link)):
            return None
    except (ValueError,TypeError,KeyError,AttributeError):
        return None
    item = {'kind':kind, 'date':day.isoformat(), 'url':link}
    for key, limit in [('title',230),('source',65),('summary',350),
                       ('company',40),('industry',48),('code',6)]:
        value = clean(row.get(key),limit)
        if value:
            item[key]=value
    if not item.get('title') or not item.get('source'):
        return None
    if not re.fullmatch(r'(?:00[0123]|30[012]|60[0135]|68[89]|920)\d{3}',item.get('code','')):
        item.pop('code',None)
    if kind=='notice' and not item.get('code'):
        return None
    if item.get('summary')==item['title']:
        item.pop('summary',None)
    item.setdefault('summary','')
    item['sector']=classify(item)
    return item


def key(text):
    return re.sub(r'[\W_]+','',text).casefold()


def merge(old, fetched, now):
    today = now.date()
    stamp = now.isoformat(timespec='minutes')
    status, combined = {}, []
    # Keep an earlier body extract when a later crawl only reaches the index.
    previous = {}
    for raw in old.get('items',[]):
        item=normalize(raw,raw.get('kind'),today)
        if item:
            previous[item['url']]=item
    for kind, limit in LIMITS.items():
        fresh=[]
        for raw in fetched.get(kind,[]):
            item=normalize(raw,kind,today)
            if not item:
                continue
            prev=previous.get(item['url'])
            if prev:
                if not item['summary'] or (kind=='notice' and prev['summary'].startswith('正文摘录') and not item['summary'].startswith('正文摘录')):
                    item['summary']=prev['summary']
                if not item.get('industry') and prev.get('industry'):
                    item['industry']=prev['industry']
                    item['sector']=classify(item)
            fresh.append(item)
        rows=fresh+[r for r in previous.values() if r['kind']==kind]
        rows.sort(key=lambda i:i['date'],reverse=True)
        urls,titles,summaries=set(),set(),set()
        unique=[]
        for row in rows:
            title=key(row['title'])
            normalized=key(row['summary'])
            if not title or row['url'] in urls or title in titles:
                continue
            if kind in ('news','policy') and len(normalized)>=30 and normalized in summaries:
                continue
            urls.add(row['url'])
            titles.add(title)
            summaries.add(normalized)
            unique.append(row)
            if len(unique)>=limit: break
        stats=old.get('status',{}).get(kind,{})
        status[kind]={'checked':stamp if fresh else stats.get('checked'),
                      'fetched':len(fresh),'count':len(unique),
                      'latest':unique[0]['date'] if unique else None,
                      'sources':sorted(set(r['source'] for r in fresh))}
        combined.extend(unique)
    if not any(s['fetched'] for s in status.values()):
        raise RuntimeError('No valid fresh results, leaving the previous deployment intact')
    combined.sort(key=lambda i:i['date'],reverse=True)
    return {'version':1,'updated':stamp,'days':DAYS,'status':status,'items':combined}


def collect(previous=()):
    import announcements, domestic, global_news
    jobs={'notice':lambda:announcements.collect(previous),'policy':domestic.policies,
          'news':domestic.news,'world':global_news.collect}
    result={}
    with ThreadPoolExecutor(max_workers=4) as pool:
        running={kind:pool.submit(fn) for kind,fn in jobs.items()}
        for name, task in running.items():
            try:
                result[name]=task.result() or []
            except Exception:
                logging.exception('%s collector unavailable',name)
                result[name]=[]
    try:
        coded=[row for row in result['news'] if row.get('code') and not row.get('industry')]
        if coded:
            announcements.enrich_industries(coded)
    except Exception as e:
        logging.warning('News industry lookup not available: %s',type(e).__name__)
    return result


def dump(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':'),allow_nan=False)


def opening(data):
    """Small, dated view of the same public snapshot, independent of user settings."""
    market=data.get('market') or {}
    values=[v[1] for v in market.get('quotes',{}).values() if v and v[0]>0 and isinstance(v[1],(float,int))]
    rows=[]
    view={'items':rows}
    if values:
        view.update(day=market['day'],n=len(values),up=sum(v>0 for v in values),
                    down=sum(v<0 for v in values),median=median(values))
    # Round-robin by channel. Prefer articles with an excerpt among ties.
    groups=[]
    for kind in LIMITS:
        choices=[r for r in data['items'] if r['kind']==kind]
        def order(r):
            text=r.get('summary','')
            useful=text.startswith('正文摘录') if r['kind']=='notice' else bool(text)
            return r['date'],useful
        groups.append(sorted(choices,key=order,reverse=True)[:6])
    budget=27*1024
    for i in range(6):
        for articles in groups:
            if i>=len(articles):
                continue
            row=articles[i]
            length=len(dump(row).encode('utf-8'))+1
            if length<=budget:
                rows.append(row)
                budget-=length
    return view


def write(data,output=FILE):
    # One valid JSON document. Lite reads the first line via a 32 KiB range.
    # The homepage can render the entire news list before the large tables.
    prefix={k:data[k] for k in ('version','updated','days','indices','opening','status') if k in data}
    if len(dump(prefix).encode('utf-8'))>=32768:
        # A growing sources list must never prevent publication of the full feed.
        prefix.pop('status',None)
    meta={k:v for k,v in data.items() if k!='items' and k not in prefix}
    body=(dump(prefix)[:-1]+',\n' if prefix else '{')+'"items":[\n'+',\n'.join(map(dump,data['items']))+'\n]'
    body+=(',\n'+dump(meta)[1:] if meta else '}')+'\n'
    assert json.loads(body)==data
    output.parent.mkdir(exist_ok=True,parents=True)
    tmp=output.with_suffix('.tmp')
    tmp.write_text(body,encoding='utf-8')
    tmp.replace(output)


def company_archive(old, collected, today):
    """Keep disclosures past the shorter homepage window without skewing its counts."""
    incoming = [dict(row, kind=k) for k in ('news', 'notice')
                for row in collected.get(k, []) if isinstance(row, dict)]
    stored = {}
    for row in incoming + old.get('companyItems', []):
        if not isinstance(row, dict) or row.get('kind') not in ('news','notice'):
            continue
        item = normalize(row, row['kind'], today, days=90)
        if not item or not item.get('code'):
            continue
        uid = (item['kind'], item['code'], key(item['title']))
        saved = stored.get(uid)
        if (not saved or item['date'] > saved['date'] or
                (saved['date'] == item['date'] and len(item['summary']) > len(saved['summary']))):
            stored[uid] = item
    counts = Counter()
    seen = set()
    rows = []
    for r in sorted(stored.values(), key=lambda i:i['date'], reverse=True):
        pair = (r['code'],r['kind'])
        uid = (r['code'], r['url'])
        if counts[pair] >= 8 or uid in seen:
            continue
        counts[pair] += 1
        seen.add(uid)
        rows.append(r)
    return rows


def morning_edition(old, data, now):
    """Freeze the first successful morning batch. Never backdate a late run."""
    now = now.astimezone(CN)
    day = now.date()
    previous = old.get('morning')
    if isinstance(previous, dict) and previous.get('asOf', '')[:10] == day.isoformat():
        return previous
    if not (6 <= now.hour < 10 and data['status']['world']['fetched']):
        return None
    since = (day - timedelta(days=1)).isoformat()
    rows = [r for r in data['items'] if r['kind']=='world' and since <= r['date'] <= day.isoformat()]
    if rows:
        return {'asOf': now.isoformat(timespec='minutes'), 'items': rows[:50]}
    return None


def main():
    import indices
    import equities, company_news, trials, market_close, tape, capital
    old=json.loads(FILE.read_text(encoding='utf-8')) if FILE.is_file() else {}
    with ThreadPoolExecutor(max_workers=1) as pool:
        company_job=pool.submit(company_news.collect)
        result=collect(old.get('items',[]))
        try:
            companies=company_job.result()
        except Exception:
            logging.exception('Company sources unavailable')
            companies={}
    for k in ('news','notice'):
        result[k]=result.get(k,[])+companies.get(k,[])
    now=datetime.now(CN)
    data=merge(old,result,now)
    data['companyItems']=company_archive(old,companies,now.date())
    morning=morning_edition(old,data,now)
    if morning:
        data['morning']=morning
    try:
        data['equities']=equities.refresh(old.get('equities',{}),now,data['items'])
    except Exception:
        logging.exception('Daily price update unavailable')
        data['equities']=old.get('equities',{})
    print('Company timeline items:',len(data['companyItems']),'Daily series:',len(data['equities']))
    closes=indices.refresh(old.get('indices'),now)
    if closes:
        data['indices']=closes
    market=market_close.refresh(old.get('market'),now,closes)
    if market:
        data['market']=market
    disclosed=tape.refresh(old.get('tape'),now,closes)
    if disclosed:
        data['tape']=disclosed
    funding=capital.refresh(old.get('capital'),now,closes)
    if funding:
        data['capital']=funding
    if not market or (closes and market['day'] < closes['days'][-1]):
        print('::warning::Broad market close could not be verified for the latest index session')
    try:
        data['trials']=trials.refresh(old.get('trials',[]),data['equities'],datetime.now(CN))
    except Exception:
        logging.exception('Forward checks unavailable, keeping previous records')
        data['trials']=old.get('trials',[])
    lines=['### Stock Desk · '+data['updated'],'','| Channel | Fetched | Stored | Latest |', '|---|---:|---:|---|']
    for kind,s in data['status'].items():
        if not s['fetched']:
            print('::warning::No new batch for '+kind+', keeping recent previous records')
        lines.append(f"| {kind} | {s['fetched']} | {s['count']} | {s['latest'] or '—'} |")
    if market:
        lines.extend(['',f"Market close {market['day']} · {len(market['quotes'])} verified "
                      f"of {len(market['names'])} listed · {len(market['groups'])} industries"])
    if disclosed:
        lines.extend(['',f"Trading disclosures through {disclosed['day']} · {len(disclosed['rows'])} reasons"])
    if funding:
        lines.extend(['',f"Margin {funding['marginDay']} · {len(funding['margin'])} stocks · "
                      f"Block trades through {funding['day']} · {sum(r[2] for r in funding['blocks'])} trades"])
    message='\n'.join(lines)
    print(message)
    print(Counter(r['sector'] for r in data['items']))
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf-8') as fp:
            fp.write(message+'\n')
    data["opening"]=opening(data)
    write(data)


if __name__=='__main__':
    main()
