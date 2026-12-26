"""Offline stock-code dictionary for looking up old trade records.

Source: CNINFO (巨潮资讯网), public issuer search dictionary.
https://www.cninfo.com.cn/new/data/szse_stock.json
The "szse_stock" dictionary includes Shanghai, Shenzhen and Beijing entries.
Keep A股, display name, issuer ID and search initials. A code is a
string, never a number. The table contains delisted issuers and historic BSE
codes as well as current codes. Names can change. This is not a list of active
listings, a complete name-change history or live market data.

Run python3 tools/names.py to verify an existing names.json against the source.
Run python3 tools/names.py --write to publish a new, checked local snapshot.
No user data or transaction records are processed by this script.
"""
from pathlib import Path
from urllib.request import Request, urlopen
import argparse
import json
import re

URL = 'https://www.cninfo.com.cn/new/data/szse_stock.json'
OUT = Path(__file__).resolve().parents[1] / 'learn' / 'names.json'
ISSUERS = OUT.parents[1] / 'kit' / 'issuers.json'
CODE = re.compile(r'(?:00[0-3]|30[0-2]|60[0135]|688|920|43[0-9]|8[37][0-9])[0-9]{3}')
NAME = re.compile(r'[A-Za-z0-9\u3400-\u9fff*\-]{2,12}')


def extract(payload):
    names = {}
    for item in payload['stockList']:
        if item.get('category') != 'A股':
            continue
        code, name = item['code'], item['zwjc'].strip()
        if not CODE.fullmatch(code) or not NAME.fullmatch(name) or not re.search(r'[\u3400-\u9fff]', name):
            raise ValueError(f'Check unexpected entry {code!r} {name!r}')
        if code in names:
            raise ValueError(f'Duplicate code {code}')
        names[code] = name
    for prefixes, minimum in [(('0', '3'), 2600), (('6',), 2150), (('920',), 200)]:
        if sum(k.startswith(prefixes) for k in names) < minimum:
            raise ValueError(f'Partial stock list for {prefixes}')
    for code, name in [('000665', '湖北广电'), ('601857', '中国石油'), ('601111', '中国国航')]:
        if names.get(code) != name:
            raise ValueError(f'Check company name change for {code}')
    return dict(sorted(names.items()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    req = Request(URL, headers={'User-Agent':'Mozilla/5.0', 'Referer':'https://www.cninfo.com.cn/'})
    with urlopen(req, timeout=60) as response:
        payload = json.load(response)
    names = extract(payload)
    issuers = {}
    for item in payload['stockList']:
        if item.get('category') == 'A股':
            org, abbr = item['orgId'], item.get('pinyin', '')
            if not re.fullmatch('[a-zA-Z0-9]+',org) or not re.fullmatch('[a-zA-Z0-9*.-]*',abbr):
                raise ValueError(f'Check CNINFO record for {item["code"]}')
            issuers[item['code']] = [org, abbr.lower()]
    verify(OUT,names,args.write)
    verify(ISSUERS,dict(sorted(issuers.items())),args.write)
    print(len(names), 'code/name and issuer pairs from', URL)


def verify(path,entries,write):
    if write:
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps(entries, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf-8')
        tmp.replace(path)
    elif entries != json.loads(path.read_text(encoding='utf-8')):
        raise ValueError('CNINFO has changed. Check the current dictionary before updating.')



if __name__ == '__main__':
    main()
