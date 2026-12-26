"""Public A-share disclosures. The displayed date is the filing date in Shanghai."""
from __future__ import annotations

import html
import logging
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
import re
import time
from collections import Counter
from datetime import date, datetime
from zoneinfo import ZoneInfo

import requests

LOG = logging.getLogger(__name__)
SHANGHAI = ZoneInfo("Asia/Shanghai")
EM = "https://np-anotice-stock.eastmoney.com/api/security/ann"
BODY = "https://np-cnotice-stock.eastmoney.com/api/content/ann"
CN = "https://www.cninfo.com.cn/new/hisAnnouncement/query"
SECTORS = "https://datacenter-web.eastmoney.com/api/data/v1/get"
CODES = re.compile(r"(?:00[0-3]|30[01]|60[0135]|68[89]|920)[0-9]{3}")
SKIP = re.compile(
    r"法律意见|见证意见|审查意见|核查意见|核查报告|独立意见|专项意见|保荐意见|"
    r"审计报告|评估报告|情况鉴证|受托管理事务报告|候选人声明|提名人声明|"
    r"管理办法|议事规则|工作细则|管理制度|会议资料|会议材料|会议决议公告|"
    r"股东大?会决议|关于召开.{0,30}股东大?会|投资者关系活动记录|"
    r"激励对象名单|公司章程[（(]|董事会换届|关于选举|决议的公告"
)
IMPORTANT = re.compile(
    r"业绩|财务|利润|年度报告|季度报告|分配|派息|分红|增持|减持|上市|停牌|复牌|"
    r"风险|异常波动|处罚|立案|警示|监管|问询|诉讼|仲裁|破产|冻结|合并|"
    r"重组|收购|出售|回购|控制权|权益变动|转让|中标|合同|签订|投资|"
    r"订单|经营|产销|股权|增资|融资|债券|展期|关联交易|补助|产能"
)


def _clean(value):
    return " ".join(re.sub(r"<[^>]*>", "", html.unescape(str(value or ""))).split())


def _item(code, company, title, day, source, url, category="", clock=""):
    code = str(code).strip()
    company, title = _clean(company), _clean(title)
    if not CODES.fullmatch(code) or not company or not title or SKIP.search(title):
        return None
    if title.startswith((company + ":", company + "：")):
        title = title[len(company) + 1:].strip()
    if not title:
        return None
    if not category or category in {"其他", "其它", "其他公告"}:
        category = "上市公司公告"
    board = "沪市" if code.startswith("6") else "北交所" if code.startswith("9") else "深市"
    summary = f"{board} {code} · {category}"
    if re.fullmatch(r"\d{4}-\d\d-\d\d \d\d:\d\d", clock):
        summary += f" · 页面发布于 {clock[5:]}"
    return dict(title=f"{company}：{title}", date=day, source=source, url=url,
                summary=summary, code=code, company=company)


def _east(row):
    # A notice can be cross-listed against a bond, B share or H share.
    sec = next((s for s in row.get("codes") or []
                if CODES.fullmatch(str(s.get("stock_code")))), None)
    article = row.get("art_code") or ""
    if not sec or not re.fullmatch(r"AN[0-9]{12,24}", article):
        return None
    code = sec["stock_code"]
    day = date.fromisoformat(row["notice_date"][:10]).isoformat()
    label = (row.get("columns") or [{}])[0].get("column_name")
    return _item(code, sec["short_name"], row.get("title_ch") or row["title"], day,
                 "东方财富", f"https://data.eastmoney.com/notices/detail/{code}/{article}.html",
                 _clean(label), (row.get("display_time") or "")[:16])


def _cninfo(row):
    path = (row.get("adjunctUrl") or "").lstrip("/")
    if not re.fullmatch(r"finalpage/\d{4}-\d\d-\d\d/\d+\.pdf", path, re.I):
        return None
    day = datetime.fromtimestamp(int(row["announcementTime"]) / 1000, SHANGHAI).date()
    return _item(row["secCode"], row["secName"], row["announcementTitle"], day.isoformat(),
                 "巨潮资讯网", f"https://static.cninfo.com.cn/{path}", _clean(row.get("announcementTypeName")))


def _get(session, end, url, *, data=None, **params):
    left = end - time.monotonic()
    if left < 2:
        return None
    try:
        # Use fixed HTTPS endpoints only, never URLs supplied by a response.
        r = session.request("POST" if data else "GET", url, params=params, data=data,
                            timeout=(min(10, left / 2), min(12, left / 2)), allow_redirects=False)
        r.raise_for_status()
        result = r.json()
        return result if isinstance(result, dict) else None
    except (requests.RequestException, ValueError) as exc:
        LOG.warning("%s: %s", url, type(exc).__name__)
        return None


def _index(session, end, primary=True):
    items, seen, per_company = [], set(), Counter()
    for page in range(1, 7):
        if primary:
            data = _get(session, end, EM, sr=-1, page_size=100, page_index=page,
                        ann_type="SHA,SZA,BJA", client_source="web", f_node=0, s_node=0)
            listing = (data or {}).get("data")
            records = listing.get("list") if isinstance(listing, dict) else None
        else:
            data = _get(session, end, CN, data=dict(
                pageNum=page, pageSize=30, column="szse", tabName="fulltext", plate="", stock="",
                searchkey="", secid="", category="", trade="", seDate="", sortName="", sortType="",
                isHLtitle="true"))
            records = (data or {}).get("announcements")
        if not records or not isinstance(records, list):
            break
        for row in records:
            try:
                item = _east(row) if primary else _cninfo(row)
            except (KeyError, TypeError, ValueError, OverflowError, AttributeError, OSError):
                continue
            if not item or item["url"] in seen or per_company[item["code"]] >= 4:
                continue
            seen.add(item["url"])
            items.append(item)
            per_company[item["code"]] += 1
        if len(items) >= 200 or time.monotonic() > end - 2:
            break
        time.sleep(0.25)
    items.sort(key=lambda i: (i["date"], bool(IMPORTANT.search(i["title"]))), reverse=True)
    return items[:200]


def _industries(session, end, items):
    """Use the latest reported industry field, never infer it from a name."""
    by_code = {}
    codes = sorted({item["code"] for item in items
                    if isinstance(item.get("code"), str) and CODES.fullmatch(item["code"])
                    and not item.get("industry")})
    for start in range(0, len(codes), 80):
        batch = ",".join(f'"{c}"' for c in codes[start:start + 80])
        payload = _get(session, end, SECTORS, reportName="RPT_LICO_FN_CPD",
                       columns="SECURITY_CODE,BOARD_NAME", pageSize=100, source="WEB", client="WEB",
                       filter=f'(ISNEW="1")(SECURITY_CODE in ({batch}))')
        result = (payload or {}).get("result")
        records = result.get("data") if isinstance(result, dict) else None
        if not isinstance(records, list):
            break
        for row in records:
            if isinstance(row, dict) and row.get("BOARD_NAME"):
                by_code[row.get("SECURITY_CODE")] = _clean(row["BOARD_NAME"])
    for item in items:
        if not item.get("industry") and item.get("code") in by_code:
            item["industry"] = by_code[item["code"]]


def enrich_industries(items: list[dict], timeout=20):
    """Fill industry in-place for records with six-digit A-share codes."""
    with requests.Session() as session:
        _industries(session, time.monotonic() + timeout, items)
    return items


# Prefer a complete sentence over a number without context. Never cut a sentence
# off at a character limit or drop the conditional part of a risk statement.
FACT = re.compile(
    r"增持|减持|要约|涉案|风险|债券|展期|万元|亿元|万股|股本|[0-9]%|元/股|股份|持股|投资|交易|上市|终止|"
    r"收到|停牌|复牌|分红|中标|签署|解除|审议|申请|担保|判决|诉讼|清算|"
    r"冻结|仲裁|监管|风险|利润|收入|变动|减值|预计|期限|展期|审批|裁定"
)
BOILERPLATE = re.compile(
    r"本公告内容|信息披露内容|虚假记载|误导性陈述|不构成投资建议|准确性和完整性|"
    r"证券代码|证券简称|公告编号|特此公告|详见|具体内容|指定信息披露|"
    r"投资者注意投资风险|如下[：:]|公告如下|保证|www\.|http:|https:|"
    r"^基于《|相关业务收入|比例增加|比例减少|[_□√☑☐]|余股|三方监管协议|履行信息披露|是否披露|是否违反|^根据《|^按照《|^上述|^该事项|^其[中余]|^具体|^详情|^对此|^附件|^同日"
)


def _fact(body):
    body = re.sub(r"\s+", "", str(body or "")[:8000])
    body = re.sub(r"[\ue000-\uf8ff●◆■★▪•]", "。", body)
    body = re.sub(r"重要内容提示[：:]|特别(?:风险)?提示[：:]", "。", body)
    body = re.sub(r"（证券简称[：:][^）]{1,25}证券代码[：:]\d{6}）", "", body)
    body = re.sub(r"（以下简称[为：:]?[“「]?[^）]{1,24}）", "", body)
    body = re.sub(r"交易实施尚需履行的审批及其他相关程序|本次交易简要内容|一、关联交易概述（一）本次交易的基本情况", "", body)
    # Omit open-ended final fragments and the long boilerplate in footers.
    choices = []
    for pos, part in enumerate(body.split("。")[:-1][:25]):
        sentence = re.sub(r"^(?:[0-9]\.(?=20\d\d年)|[（(][0-9一二三四五六七八九十]+[）)]|[0-9]+[、.](?!\d))", "", part)
        if len(sentence) > 79:
            # Very long risks often put the company name immediately before 股票.
            # Keep the complete subject and all the conditions in a short excerpt.
            sentence = re.sub(r"^[\u4e00-\u9fff（）A-Za-z0-9]{2,20}股份(?:有限)?公司(?=股票)", "公司", sentence)
        if len(sentence) > 79 and not re.search(r"如果|[若如]|一旦|假设|[或且]者|但[是因]", sentence):
            tail = re.search(r"(?:同意公司|本次交易金额|交易金额分别为|同意对本期债券|增持股份金额不低于|增持金额不低于|实际募集资金净额为).{9,67}$", sentence)
            if "，根据" in sentence and "偏离值" in sentence:
                sentence = sentence.split("，根据")[0]
            elif tail and sentence[tail.start()-1:tail.start()] in ("，","；"):
                sentence = tail.group()
            elif "，占公司" in sentence:
                sentence = sentence.split("，占公司")[0]
        if re.search(r"^要约收购价格：|^涉案的金额：", sentence) and len(sentence) < 70:
            choices.append((31, -pos, sentence))
        if not (13 <= len(sentence) <= 79) or BOILERPLATE.search(sentence) or not FACT.search(sentence):
            continue
        if re.search(r"^[一二三四五六七八九十]+、|[<>\ufffd]|^[，：；]|\d{10,}|\(cid:", sentence):
            continue
        if any(sentence.count(l) != sentence.count(r) for l, r in ("（）", "()", "《》", "“”")):
            continue
        score = max(0, 12 - pos * 2)
        score += 12 if re.search(r"\d(?:\.\d+)?(?:%|元|万元|亿元|万股|股|件)", sentence) else 0
        score += 9 if re.search(r"停牌|复牌|终止上市|触及|裁定|退市|冻结|立案|拟|尚需|签署|中标|解除|风险提示|增持计划已实施|本次增持|调整为|续签", sentence) else 0
        score += 3 if re.search(r"公司|股票|截至|本次|本期", sentence) else 0
        score -= 8 if re.search(r"曾于|已于.+披露|已披露|披露了|前次|前述|未发现|本次交易不构成", sentence) else 0
        if re.search(r"签署《|过去12个月|前期|相关业务收入|收购人从|减持主体", sentence):
            score -= 7
        if re.search(r"偏离值|累计增持|本次增持|交易金额分别为|已依法解除|万元的价格|已实施完毕|同意对本期债券", sentence):
            score += 12
        if score >= 8:
            choices.append((score, -pos, sentence))
    return max(choices)[2] if choices else ""


def _pdf(session, end, article):
    # Bound input size, request time, parser memory and parser wall time.
    remaining = end - time.monotonic()
    if remaining < 4:
        return ""
    try:
        url = f"https://pdf.dfcfw.com/pdf/H2_{article}_1.pdf"
        timeout = min((remaining - 2) / 2, 7)
        with session.get(url, stream=True, timeout=timeout, allow_redirects=False) as r:
            r.raise_for_status()
            raw = bytearray()
            for chunk in r.iter_content(64 * 1024):
                if len(raw) + len(chunk) > 2_500_000 or time.monotonic() >= end - 2:
                    return ""
                raw.extend(chunk)
        if not raw.startswith(b"%PDF-"):
            return ""
        result = subprocess.run([sys.executable, __file__, "--pdf"], input=bytes(raw),
                                capture_output=True, timeout=2, check=True)
        return result.stdout.decode("utf-8", "ignore")
    except (requests.RequestException, OSError, subprocess.SubprocessError):
        return ""


def _details(end, items):
    """Two low-rate queues with an independent circuit breaker per source."""
    def worker(batch):
        api_errors = failures = 0
        with requests.Session() as session:
            for item in batch:
                if time.monotonic() >= end - 3 or failures >= 3:
                    break
                article = item["url"].rsplit("/", 1)[-1].split(".")[0]
                body = ""
                if api_errors < 1:
                    payload = _get(session, end, BODY, art_code=article, client_source="web", page_index=1)
                    data = (payload or {}).get("data")
                    if isinstance(data, dict) and data.get("art_code") == article:
                        body = data.get("notice_content")
                    if not body:
                        api_errors += 1
                if not body:
                    body = _pdf(session, end, article)
                failures = 0 if body else failures + 1
                if fact := _fact(body):
                    item["summary"] = "正文摘录 · " + fact + "。" + item["summary"]
                time.sleep(0.7)

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(worker, [items[:36:2], items[1:36:2]]))


def collect(previous=()) -> list[dict]:
    """Get recent A-share notices. A failed enrichment never discards the index."""
    start = time.monotonic()
    with requests.Session() as session:
        items = _index(session, start + 35)
        if not items:
            items = _index(session, start + 55, primary=False)
        if items:
            _industries(session, start + 65, items)
            if items[0]["source"] == "东方财富":
                # build.py keeps successful excerpts from the previous feed.
                # Consider new notices first, then retry incomplete records.
                old = {row["url"]: str(row.get("summary") or "").startswith("正文摘录")
                       for row in previous if isinstance(row, dict)
                       and row.get("kind") == "notice" and isinstance(row.get("url"), str)}
                pending = [row for row in items if not old.get(row["url"])]
                pending.sort(key=lambda row: row["url"] in old)
                if pending:
                    _details(start + 85, pending[:36])
        return items


if __name__ == "__main__" and sys.argv[1:] == ["--pdf"]:
    import io
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (384 << 20, 384 << 20))
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(sys.stdin.buffer.read(2_500_001)))
    text = "\n".join(p.extract_text() for p in reader.pages[:2])
    sys.stdout.buffer.write(text[:8000].encode("utf-8", "ignore"))
