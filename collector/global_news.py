"""Public international RSS/Atom feeds and the HKMA open API. No article scraping."""

import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from email.utils import parsedate_to_datetime
from html import unescape
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo

import requests
from lxml import etree

SHANGHAI = ZoneInfo("Asia/Shanghai")
MARKET, FINANCE, TECH = "宏观市场", "金融地产", "科技电子"

# Source, feed, default industry, inclusion filter, maximum results per feed.
FEEDS = [
    ("香港电台", "https://rthk.hk/rthk/news/rss/c_expressnews_cfinance.xml", MARKET,
     r"美元|美股|納指|日股|日本|國際油價|原油|油組|中東|航運|霍爾木茲|地緣|金價|倫敦|歐元|歐洲|英法|歐股|聯儲|美債|韓股|美國|日圓|關稅", 10),
    ("香港金管局", "https://api.hkma.gov.hk/public/press-releases?lang=sc", FINANCE,
     r"人民币|货币|利率|跨境|流动资|交易所|外汇储备|贸易融资|银行业|量子金融|信贷", 5),
    ("联合国新闻", "https://news.un.org/feed/subscribe/zh/news/topic/economic-development/feed/rss.xml", MARKET,
     r"货币|经济|利率|债务|人工智能|芯片|贸易|粮食|农业|石油|能源|价格|航运|通胀|金融|关税|旅游", 5),
    ("联合国新闻", "https://news.un.org/feed/subscribe/zh/news/all/rss.xml", MARKET,
     r"商船|航运|港口|原油|能源|天然气|海事|粮价|运河|关税|贸易|供应链|停火|空域|封锁|红海|霍尔木兹|中东|制裁|冲突|粮食安全", 9),
    ("国际原子能机构", "https://www.iaea.org/zh/feeds/topnews", "能源电力",
     r"核电|反应堆|核能|铀矿|电力|发电|燃料", 3),
    ("英伟达中文博客", "https://blogs.nvidia.cn/feed/", TECH, "", 4),
    ("三星电子新闻中心", "https://news.samsung.com/tw/feed", TECH,
     r"UFS|HBM|DRAM|SSD|NVIDIA|晶片|記憶體|半導體|處理器|顯示器|通訊|vRAN|Bespoke|5G|6G|OLED|Exynos|摺疊", 4),
    ("苹果新闻中心", "https://www.apple.com.cn/newsroom/rss-feed.rss", TECH,
     r"发布|推出|公布|智能|芯片|供应链|生产|投资|拓展|合作|制造|业绩", 3),
    ("SK 海力士", "https://news.skhynix.com/en/feed/", TECH,
     r"HBM|DRAM|NAND|SSD|memory|semiconductor|financial results", 1),
    ("美联储", "https://www.federalreserve.gov/feeds/press_all.xml", FINANCE,
     r"monetary|FOMC|open market|interest rate|banking regulation|capital|liquidity|stress test|inflation", 5),
    ("欧洲央行", "https://www.ecb.europa.eu/rss/press.html", FINANCE,
     r"monetary policy|interest rates|wage tracker|prudential|capital buffer|inflation|financial stability", 5),
    ("日本央行", "https://www.boj.or.jp/en/rss/whatsnew.xml", MARKET,
     r"^quarterly schedule of outright|^liquidity indicators|^services producer|^minutes of the monetary|^statement on monetary|^outlook for economic|^indicators for core CPI|^corporate goods price|^Tankan|^developments in real exports", 4),
    ("英国央行", "https://www.bankofengland.co.uk/rss/news", MARKET,
     r"^Bank Rate |^Minutes of the Money Market|regarding CPI Inflation|^Monetary Policy Report|^Financial Stability Report", 3),
    ("美国能源信息署", "https://www.eia.gov/rss/todayinenergy.xml", "能源电力",
     r"oil|gas|electricity|power|nuclear|coal|energy|diesel|solar|wind|renewable|fuel|LNG|refiner", 5),
    ("美国经济分析局", "https://www.bea.gov/news/rss.xml", MARKET,
     r"^GDP[, ]|^Personal Income and Outlays|^U.S. International", 4),
    ("世贸组织", "https://www.wto.org/library/rss/latest_news_e.xml", MARKET,
     r"trade policy review|trade in services|tariff|duties|goods trade|barometer|subsidies|dispute|export restrictions", 4),
    *(("美国劳工统计局", f"https://www.bls.gov/feed/{name}.rss", MARKET, "", 1)
      for name in ("ppi", "cpi", "ximpim", "empsit")),
]

# Prefer a precise Chinese subject line. Original English titles remain available
# for comparison. Never infer a decision, a direction or a figure from a topic.
SUBJECTS = [
    (r"^Quarterly Schedule of Outright Purchases of Japanese Government Bonds", "日本央行公布季度国债购买安排"),
    (r"^Liquidity Indicators in the JGB Markets", "日本国债市场流动性指标"),
    (r"^Services Producer Price Index", "日本服务业生产者价格指数"),
    (r"^Minutes of the Monetary Policy Meeting", "日本央行公布货币政策会议纪要"),
    (r"^Statement on Monetary", "日本央行发布货币政策声明"),
    (r"^Outlook for Economic", "日本央行经济与物价展望"),
    (r"^Indicators for Core CPI", "日本核心消费价格指数相关指标"),
    (r"^Corporate Goods Price", "日本企业商品价格指数"),
    (r"^Tankan", "日本央行短观调查"),
    (r"^Developments in Real Exports", "日本实际进出口数据"),
    (r"^Personal Income and Outlays", "美国个人收入与支出"),
    (r"^GDP[, ]", "美国国内生产总值数据"),
    (r"International Transactions and Investment Position", "美国国际收支与国际投资头寸"),
    (r"International Trade in Goods and Services", "美国货物和服务贸易数据"),
    (r"^CPI ", "美国消费价格指数（CPI）"),
    (r"^PPI ", "美国生产者价格指数（PPI）"),
    (r"import prices|export prices", "美国进出口价格指数"),
    (r"jobless rate|payroll employment|unemployment rate", "美国非农就业与失业率数据"),
    (r"Minutes of the Federal Open Market Committee", "美联储公布联邦公开市场委员会会议纪要"),
    (r"issues FOMC statement", "美联储发布联邦公开市场委员会声明"),
    (r"release economic projections", "美联储公布经济预测"),
    (r"additional capital requirement for the largest", "美联储公布大型银行附加资本要求安排"),
    (r"invites comment.*banking regulations", "美联储就银行监管规则调整征求意见"),
    (r"updates macroprudential policy strategy for banking", "欧洲央行更新银行业宏观审慎政策策略"),
    (r"Eurosystem position paper.*prudential", "欧元体系提出欧盟审慎监管框架改革建议"),
    (r"^ECB wage tracker", "欧洲央行薪资追踪指标"),
    (r"^Monetary policy decisions$", "欧洲央行公布货币政策决定"),
    (r": The .+ monetary policy decision$", "欧洲央行官员解读货币政策决定"),
    (r"^Decisions taken by the Governing Council of the ECB \(in addition", "欧洲央行公布利率决定以外的管委会决议"),
    (r"^Minutes of the Money Market Committee", "英国央行公布货币市场委员会会议纪要"),
    (r"regarding CPI Inflation", "英国央行行长与财政大臣就通胀问题往来函件"),
    (r"^Bank Rate ", "英国央行公布基准利率决定"),
    (r"^EU natural gas storage", "欧盟天然气库存情况"),
    (r"plan to increase nuclear capacity", "核电运营商计划提高装机容量"),
    (r"global seaborne diesel exports", "全球柴油海运出口情况"),
    (r"oil|petroleum", "石油市场"),
    (r"natural gas|LNG", "天然气市场"),
    (r"electricity|power generation", "电力市场"),
    (r"^Trade Policy Review", "世贸组织贸易政策审议"),
    (r"Panel to review additional duties imposed by the United States on products from Brazil", "世贸组织专家组将审查美国对巴西产品加征的关税"),
    (r"WTO and OECD issue updated .*dataset on trade in services", "世贸组织与经合组织更新服务贸易数据"),
    (r"trade in services", "国际服务贸易数据与政策"),
    (r"fisheries subsidies", "世贸组织渔业补贴议题"),
    (r"SK hynix unveils next-generation HBM STCO platform", "SK 海力士发布新一代 HBM STCO 平台"),
]

SECTORS = [
    (r"金價|黃金|銅價|鋁價|金属", "原料化工"),
    (r"石油|油價|天然气|原油|核电|核能|oil|gas|coal", "能源电力"),
    (r"风电|光伏|solar|wind power|renewable", "新能源"),
    (r"商船|海事|航运|运河|港口", "交通物流"),
    (r"粮|农产品|农业|渔业|食品|fisheries", "农业食品"),
    (r"Music|播客|影视|旅[游客]", "传媒文旅"),
    (r"人工智能|AI 模型|vRAN|跨境数据|无线网络", "软件通信"),
    (r"芯片|半导体|晶片|記憶體|HBM", TECH),
    (r"FOMC|monetary policy|inflation|wage tracker", MARKET),
]


def _market_data(text):
    """Extract clearly labelled reported figures only, never a live quote."""
    numbers = []
    for expr, label in [
        (r"日經平均指數上午收市報([\d,.]+)點", "日经指数午盘收报{}点"),
        (r"日經平均指數較早時報([\d,.]+)點", "日经指数盘中报{}点"),
        (r"東京地區整體消費者物價指數（CPI）按年上升([\d.]+%)", "东京整体 CPI 同比上涨{}"),
        (r"倫敦布蘭特期油(?:收市)?報每桶([\d.]+)美元", "布伦特原油期货每桶{}美元"),
        (r"紐約期油(?:收市)?報每桶([\d.]+)美元", "纽约原油期货每桶{}美元"),
        (r"美元指數[^。]{0,40}在紐約尾市報([\d.]+)", "美元指数在纽约尾盘报{}"),
        (r"英國富時100指數收市報([\d,.]+)點", "英国富时100指数收报{}点"),
        (r"法國CAC指數報([\d,.]+)點", "法国 CAC 指数报{}点"),
        (r"紐約(\d+月)期金收市報([\d.]+)美元", "纽约{}黄金期货收报{}美元"),
    ]:
        if match := re.search(expr, text):
            numbers.append(label.format(*match.groups()))
    return "，".join(numbers[:2]) + "。" if numbers else ""


def _display(title, description, source):
    if re.search(r"[\u3400-\u9fff]", title):
        if source == "香港电台":
            return title, _market_data(description)
        sentences = re.findall(r"[^。！？]+[。！？]", description)
        brief = next((s.strip() for s in sentences if 12 <= len(s) <= 68
                      and not s.startswith(("编者注", "*", "▲")) and s != title + "。"), "")
        return title, brief

    # These narrowly defined numeric templates preserve units, period and sign.
    match = re.match(r"Bank Rate (maintained at|reduced to|increased to) ([\d.]+%)", title, re.I)
    if source == "英国央行" and match:
        change = {"maintained at": "维持在", "reduced to": "下调至", "increased to": "上调至"}
        return f"英国央行将基准利率{change[match[1].lower()]}{match[2]}", title
    match = re.match(r"Real gross domestic product \(GDP\) (increased|decreased) at an annual rate of ([\d.]+) percent in the (first|second|third|fourth) quarter of (\d{4})", description)
    if match and title.startswith("GDP"):
        quarter = {"first": "一", "second": "二", "third": "三", "fourth": "四"}[match[3]]
        change = "增长" if match[1] == "increased" else "下降"
        return f"美国{match[4]}年{quarter}季度实际 GDP 按年率计算{change}{match[2]}%", title
    match = re.match(r"EU natural gas inventories are the lowest they've been at this time of year since (\d{4})\.", description)
    if source == "美国能源信息署" and match:
        return f"欧盟天然气库存降至{match[1]}年以来同期最低水平", title
    match = re.fullmatch(r"ECB wage tracker at ([\d.]+%) in (\d{4})", title)
    if match:
        return f"欧洲央行薪资追踪指标显示{match[2]}年薪资增幅为{match[1]}", title
    for pattern, subject in SUBJECTS:
        if re.search(pattern, title, re.I):
            return subject, title
    return title, ""


def _clean(value):
    return " ".join(unescape(re.sub(r"<[^>]*>", " ", value or "")).split())


def _date(value):
    try:
        dt = datetime.fromisoformat(value)
    except ValueError:
        dt = parsedate_to_datetime(value)
    return dt.replace(tzinfo=SHANGHAI) if dt.tzinfo is None else dt.astimezone(SHANGHAI)


def _records(body, source):
    if source == "香港金管局":
        for row in json.loads(body)["result"]["records"]:
            yield row["title"], row["link"], row["date"], ""
        return
    tree = etree.fromstring(body, etree.XMLParser(resolve_entities=False, no_network=True))
    for item in tree.iter("{*}item", "{*}entry"):
        values = {}
        for element in item:
            if not isinstance(element.tag, str):
                continue
            name = etree.QName(element).localname
            if name == "link" and element.get("rel", "alternate") != "alternate":
                continue
            values.setdefault(name, element.get("href") or element.text or "")
        url = values.get("guid" if source == "联合国新闻" else "link")
        date = next((values.get(k) for k in ("pubDate", "published", "date", "updated") if values.get(k)), None)
        if url and date and values.get("title"):
            yield values["title"], url, date, values.get("description") or values.get("content", "")


def _read(feed, now):
    source, endpoint, default, include, limit = feed
    headers = {"User-Agent": "StockDeskRSS/1.0 (+https://github.com/siempre-2004/stock-desk)"}
    with requests.get(endpoint, headers=headers, timeout=(4, 8), stream=True) as response:
        response.raise_for_status()
        body = bytearray()
        for block in response.iter_content(65536):
            body.extend(block)
            if len(body) > 3_000_000:
                raise ValueError("feed exceeds size limit")
    host = {"香港电台": "news.rthk.hk", "香港金管局": "www.hkma.gov.hk"}.get(source, urlsplit(endpoint).hostname)
    results = {}
    for raw, link, date, desc in _records(bytes(body), source):
        try:
            timestamp = _date(date.strip())
            if not now.date() - timedelta(days=13) <= timestamp.date() <= now.date() or timestamp > now:
                continue
            url = urlsplit(urljoin(endpoint, link.strip()))
            if url.scheme not in ("http", "https") or url.netloc != host:
                continue
            href = url._replace(scheme="https", fragment="").geturl()
            title = _clean(raw)
            if not title or not re.search(include, title, re.I) or title.startswith(("【世界进行时】", "【子午播报】")):
                continue
            heading, summary = _display(title, _clean(desc), source)
            industry = next((sector for pattern, sector in SECTORS if re.search(pattern, title, re.I)), default)
            results.setdefault(href, (timestamp, dict(title=heading, date=timestamp.date().isoformat(),
                                                      source=source, url=href, summary=summary, industry=industry)))
        except (ValueError, TypeError, OverflowError) as error:
            logging.warning("%s: invalid entry (%s)", source, error)
    return sorted(results.values(), key=lambda row: row[0], reverse=True)[:limit]


def collect():
    """Fetch independently, then deduplicate by canonical article URL and rank by time."""
    now = datetime.now(SHANGHAI)
    articles = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        tasks = [(f[0], pool.submit(_read, f, now)) for f in FEEDS]
        for source, task in tasks:
            try:
                for moment, row in task.result():
                    articles.setdefault(row["url"], (moment, row))
            except (requests.RequestException, etree.XMLSyntaxError, ValueError, KeyError, TypeError) as error:
                logging.warning("Skipping %s feed: %s", source, error)
    return [row for _, row in sorted(articles.values(), key=lambda p: p[0], reverse=True)[:50]]
