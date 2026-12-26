"""Issuer-specific headlines and filings for the K-line viewer.

The issuer page retains a 90-calendar-day window. build.merge separately checks
dates for the shorter news digest. A headline is only a mention, not a filing.
"""
from datetime import date, datetime
import json
import logging
from queue import Queue, Empty
import re
from threading import Thread
from time import monotonic, sleep
from urllib.request import build_opener, HTTPRedirectHandler, Request
from zoneinfo import ZoneInfo

from lxml import html

CN = ZoneInfo("Asia/Shanghai")
DEADLINE = 31
PER_KIND = 6
# Website topics, not a formal exchange industry classification.
STOCKS = {
    "000665": ("湖北广电", "传媒文旅"),
    "601857": ("中国石油", "能源电力"),
    "601111": ("中国国航", "交通物流"),
    "600519": ("贵州茅台", "农业食品"),
    "002594": ("比亚迪", "汽车出行"),
    "300750": ("宁德时代", "新能源"),
    "688981": ("中芯国际", "科技电子"),
    "000811": ("冰轮环境", "工业制造"),
    "600529": ("山东药玻", "医药健康"),
    "603208": ("江山欧派", "消费零售"),
    "002003": ("伟星股份", "消费零售"),
    "002891": ("中宠股份", "农业食品"),
    "603338": ("浙江鼎力", "工业制造"),
    "603069": ("海汽集团", "交通物流"),
}
FOCUS = tuple(STOCKS)[:3]
SINA = "https://vip.stock.finance.sina.com.cn/corp/go.php/vCB_AllNewsStock/symbol/{}.phtml"
NOTICE = ("https://np-anotice-stock.eastmoney.com/api/security/ann?"
          "sr=-1&page_size=100&page_index=1&ann_type=A&stock_list=")
CONTENT = ("https://np-cnotice-stock.eastmoney.com/api/content/ann?"
           "art_code={}&client_source=web&page_index=1")
ARTICLE = re.compile(
    r"https://finance\.sina\.com\.cn/(?:[A-Za-z0-9_-]+/){1,6}"
    r"(20\d\d-\d\d-\d\d)/doc-[a-zA-Z0-9]+\.shtml")
LINK_ONLY = re.compile(
    r"https://(?:(?:t\.)?cj\.sina\.cn/articles/view/\d+/[A-Za-z0-9]+|wap\.cj\.sina\.cn/pc/7x24/\d+)")
_EXCLUDE = re.compile(r"法律意见|见证意见|会议资料|议事规则|管理制度|候选人声明|H股公告|月报表|董事名单与其角色")
_ALIASES = {
    "601111": re.compile(r"中国国际航空股份|中国国航|(?:^|[，。 、：“】])国航(?![天母海运协局空])"),
    "601857": re.compile(r"中国石油(?!大学|化工|集团|和化学|天然气集团|青年|流通)|中石油(?!集团)"),
    "000665": re.compile(r"湖北广电(?!融媒|台|总台)|湖北省广播电视信息网络股份"),
}


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _fetch(url, timeout):
    request = Request(url, headers={"User-Agent": "StockDesk/1.0 (+https://siempre-2004.github.io/stock-desk/)"})
    with build_opener(_NoRedirect).open(request, timeout=timeout) as response:
        body = response.read(800_001)
    if len(body) > 800_000:
        raise ValueError("unexpected response size")
    return body


def _html(raw):
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("gb18030")
    return html.fromstring(text)


def _tidy(raw):
    return " ".join(raw.split())


def _recent(day, today):
    try:
        stamp = date.fromisoformat(day)
        return stamp.isoformat() == day and 0 <= (today - stamp).days < 90
    except (TypeError, ValueError):
        return False


def _related(code, title):
    pattern = _ALIASES.get(code)
    return bool(pattern.search(title)) if pattern else STOCKS[code][0] in title


def _event(title):
    """Reduce syndicated repeats, keeping different plans and completed trades separate."""
    plan = re.match(r"(.{2,10}?)(?:：)?拟.*(?:出售|减持)", title)
    if plan:
        return "拟减持" + plan[1]
    for action in ("质押", "中标", "大宗交易", "落成", "募资"):
        amount = re.search(r"\d+(?:\.\d+)?(?:亿元|万元|万股|座)", title)
        if action in title and amount:
            return action + amount[0]
    return re.sub(r"[\W_]", "", title)


def _headlines(raw, code, today):
    name, topic = STOCKS[code]
    root = _html(raw)
    if not _tidy(root.xpath("string(//title)")).startswith(f"{name}({code})个股资讯"):
        return []
    found, seen = {}, set()
    for a in root.xpath('//div[@class="datelist"]//a[@href]'):
        title = _tidy(a.text_content())
        if not (6 <= len(title) <= 150 and _related(code, title)):
            continue
        if re.search(r"目标价|评级|牛熊证|投资建议|买入推荐|优惠券|[<>]", title):
            continue
        link = a.get("href")
        stamp = a.getprevious().tail if a.getprevious() is not None else a.getparent().text
        m = re.fullmatch(r"\s*(20\d\d-\d\d-\d\d)\s+\d\d:\d\d\s*", stamp or "")
        if not m or not _recent(m[1], today):
            continue
        article = ARTICLE.fullmatch(link)
        if not (article and article[1] == m[1] or LINK_ONLY.fullmatch(link)):
            continue
        key = _event(title)
        previous = found.get(key)
        if previous and abs((date.fromisoformat(previous["date"])-date.fromisoformat(m[1])).days) > 1:
            key += m[1]
            previous = found.get(key)
        if link in seen or (previous and (not article or ARTICLE.fullmatch(previous["url"]))):
            continue
        seen.add(link)
        found[key] = dict(kind="news", company=name, code=code, industry=topic,
                          date=m[1], title=title, url=link, source="新浪财经", summary="")
    return list(found.values())[:PER_KIND]


def _notices(raw, codes, today):
    groups = {c: [] for c in codes}
    seen = set()
    records = json.loads(raw)["data"]["list"]
    for record in records:
        try:
            article = record["art_code"]
            if not re.fullmatch(r"AN[0-9]{12,24}", article) or article in seen:
                continue
            stamp = record["notice_date"][:10]
            if not _recent(stamp, today):
                continue
            matches = [s for s in record["codes"] if s.get("stock_code") in groups]
            if len(matches) != 1:
                continue
            code = matches[0]["stock_code"]
            name, topic = STOCKS[code]
            title = _tidy(record.get("title_ch") or record["title"])
            if matches[0]["short_name"] != name or not title.startswith((name + ":", name + "：")):
                continue
            if len(groups[code]) >= PER_KIND or _EXCLUDE.search(title):
                continue
            board = "沪市" if code.startswith("6") else "深市"
            category = (record.get("columns") or [{}])[0].get("column_name") or "公司公告"
            summary = f"{board} {code} · {category}"
            clock = (record.get("display_time") or "")[:16]
            if re.fullmatch(r"20\d\d-\d\d-\d\d \d\d:\d\d", clock):
                summary += " · 页面发布于 " + clock[5:]
            url = f"https://data.eastmoney.com/notices/detail/{code}/{article}.html"
            seen.add(article)
            groups[code].append(dict(kind="notice", date=stamp, source="东方财富", url=url,
                code=code, company=name, industry=topic, title=title.replace(":", "：", 1), summary=summary))
        except (KeyError, TypeError, ValueError, IndexError, AttributeError):
            continue
    return [row for group in groups.values() for row in group]


def _excerpt(raw, row):
    """Match the article ID or headline and date, then take one complete sentence."""
    code = row["code"]
    if row["kind"] == "notice":
        data = json.loads(raw)["data"]
        article = row["url"].rsplit("/", 1)[-1].split(".")[0]
        if (data["art_code"] != article or data["notice_date"][:10] != row["date"]
                or str(data.get("is_ai_summary", "0")) != "0"
                or not any(s.get("stock") == code for s in data["security"])):
            return ""
        body = re.sub(r"\s+", "", data["notice_content"][:4500])
        body = re.sub(r"（证券简称：[^）]{1,60}）", "", body)
        body = re.sub(r"一、股票交易异常波动的情况介绍|重要内容提示：|特别提示：", "", body)
        paragraphs = [body]
    else:
        root = _html(raw)
        heading = _tidy(root.xpath("string(//h1)"))
        stamp = root.xpath('string(//span[@class="date"])')
        day = date.fromisoformat(row["date"])
        if heading != row["title"] or day.strftime("%Y年%m月%d日") not in stamp:
            return ""
        paragraphs = [_tidy(n.text_content()) for n in root.xpath('//div[@id="artibody"]//p')[:7]]
    for p in paragraphs:
        for sentence in p.split("。")[:-1][:12]:
            s = sentence.strip()
            if not 16 <= len(s) <= 124 or s in row["title"]:
                continue
            if re.search(r"保证|公告编号|特此公告|详见|投资建议|投资风险|敬请|候选人|[<>■]|http|^其中|^\d+[\.、]|^[一二三四五六七八九十]、", s):
                continue
            if any(s.count(a) != s.count(b) for a,b in ("（）","《》","“”")):
                continue
            if row["kind"] == "news":
                if _related(code, s) or code in s:
                    return s + "。"
            elif re.search(r"偏离值|拟吸收|交易|同比|环比|投资|归母|持股|补选|减持|分红|审议通过|利润|终止", s):
                return "正文摘录 · " + s + "。" + row["summary"]
    return ""


def _indexes(kind, target, today, fetch):
    if kind == "notice":
        return _notices(fetch(NOTICE + ",".join(target)), target, today)
    symbol = ("sh" if target.startswith("6") else "sz") + target
    return _headlines(fetch(SINA.format(symbol)), target, today)


def _details(rows):
    for code in FOCUS:
        targets = [row for row in rows if row["code"] == code]
        if not targets:
            continue
        if targets[0]["kind"] == "news":
            targets = [row for row in targets if ARTICLE.fullmatch(row["url"])]
        else:
            targets = [row for row in targets if not re.search("会议决议|关于召开", row["title"])]
        yield from targets[:2]


def collect():
    """At most 19 index requests and 12 optional detail requests.

    Bounded queues, two publishers. Only the calling thread assembles the return
    value. Completed indexes survive slow details and publisher outages.
    """
    deadline = monotonic() + DEADLINE
    today = datetime.now(CN).date()
    codes = tuple(STOCKS)
    out = Queue()

    def fetch(url):
        remaining = deadline - monotonic()
        if remaining < 1:
            raise TimeoutError
        return _fetch(url, min(remaining, 14))

    def worker(kind, jobs):
        try:
            while monotonic() < deadline:
                try:
                    target = jobs.get_nowait()
                except Empty:
                    break
                try:
                    rows = _indexes(kind, target, today, fetch)
                    out.put(rows)
                    for row in _details(rows):
                        sleep(0.35)
                        url = row["url"]
                        if kind == "notice":
                            url = CONTENT.format(url.rsplit("/", 1)[-1].split(".")[0])
                        try:
                            excerpt = _excerpt(fetch(url), row)
                            if excerpt:
                                out.put([dict(row, summary=excerpt)])
                        except Exception as exc:
                            logging.info("No company excerpt: %s", type(exc).__name__)
                except Exception as exc:
                    logging.warning("No %s for %s: %s", kind, target, type(exc).__name__)
                sleep(0.35)
        finally:
            out.put(None)

    workers = 0
    for kind, targets, n in (
            ("news", codes, 3),
            ("notice", [codes[i:i+3] for i in range(0, len(codes), 3)], 2)):
        jobs = Queue()
        for target in targets:
            jobs.put(target)
        for _ in range(n):
            Thread(target=worker, args=(kind, jobs), daemon=True).start()
            workers += 1

    results = {"news": {}, "notice": {}}
    while workers:
        try:
            group = out.get(timeout=max(0, deadline - monotonic()))
        except Empty:
            break
        if group is None:
            workers -= 1
        else:
            for row in group:
                results[row["kind"]][row["code"], row["url"]] = row
    return {kind: sorted(rows.values(), key=lambda r: (r["date"], r["code"]), reverse=True)
            for kind, rows in results.items()}
