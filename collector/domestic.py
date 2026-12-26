"""Public mainland sources. No credentials, market quotes or trading signals.

One worker per publisher. Resolve dates on the original pages, not "hours ago"
labels on the index. All times published by these sources are in mainland China.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from time import monotonic
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen
from zoneinfo import ZoneInfo
import json
import logging
import re

from lxml import html

_LOG = logging.getLogger(__name__)
_CN = ZoneInfo("Asia/Shanghai")
_DATE = re.compile(r"(20\d\d)[年/.-](\d{1,2})[月/.-](\d{1,2})")
_RELEVANT = re.compile(
    r"A股|沪深|股市|新股|退市|资本市场|证监会|上交所|深交所|北交所|央行|人民银行|"
    r"货币政策|上市公司|科创板|创业板|股份|监管|股东|解禁|基金|股票|ETF|股份回购|"
    r"股息|增持|减持|首发|IPO|统计局|工业增加值|半导体|新能源|制造业|机器人|"
    r"算力|人工智能|财政政策|消费税|利率|产能|光伏|业绩|净利润|工业企业|并购"
)
_CODE = re.compile(
    r"(?<![\d.])(?:00[0123]|30[01]|60[0135]|68[89]|920)\d{3}(?!\d)"
)

# Source, index page, anchor path, allowed article paths, body containers,
# and the maximum number of article requests per run.
_POLICY = [
    ("中国证监会", "https://www.csrc.gov.cn/",
     "//a[@href]", r"/csrc/c100028/c\d+/content\.shtml", "detail-news", 6),
    ("中国人民银行", "https://www.pbc.gov.cn/goutongjiaoliu/113456/113469/index.html",
     "//a[@istitle='true']", r"/goutongjiaoliu/113456/113469/\d+/index\.html", "zoom1", 5),
    ("国家发展改革委", "https://www.ndrc.gov.cn/xxgk/zcfb/tz/",
     "//ul[@class='u-list']/li/a", r"/xxgk/zcfb/tz/\d+/t\d+_\d+\.html", "TRS_Editor", 5),
    ("国家统计局", "https://www.stats.gov.cn/sj/zxfb/",
     "//div[@class='list-content']//li/a", r"/sj/zxfb/\d+/t\d+_\d+\.html", "trs_editor_view", 5),
    ("上海证券交易所", "https://www.sse.com.cn/aboutus/mediacenter/hotandd/",
     "//dd/a[@href]", r"/aboutus/mediacenter/hotandd/c/c_\d+_\d+\.shtml", "allZoom", 4),
]
_NEWS = [
    ("证券时报", "https://www.stcn.com/article/list/company.html",
     "//div[@class='tt']/a", r"/article/detail/\d+\.html", "detail-content", 8),
    ("上海证券报", "https://www.cnstock.com/",
     "//a[starts-with(@href,'/commonDetail/')]", r"/commonDetail/\d+", "cnstock", 8),
    ("中国新闻网", "https://www.chinanews.com.cn/finance/",
     "//a[contains(@href,'/cj/')]", r"/cj/20\d\d/\d\d-\d\d/\d+\.shtml", "left_zw", 6),
]


def _fetch(url):
    with urlopen(url, timeout=6) as response:
        if urlsplit(response.url).hostname != urlsplit(url).hostname:
            raise ValueError("unexpected redirect host")
        data = response.read(3_000_000)
    try:
        page = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        page = data.decode("gb18030")
    return html.fromstring(page)


def _tidy(value):
    return re.sub(r"\s+", " ", value or "").strip()


def _date(value):
    found = _DATE.search(value)
    return date(*map(int, found.groups())) if found else None


def _links(feed):
    source, base, query, allowed, _, limit = feed
    root = _fetch(base)
    links = {}
    for a in root.xpath(query):
        label = _tidy(a.get("title") or a.text_content()).lstrip("- ")
        url = urljoin(base, a.get("href", ""))
        path = urlsplit(url)
        if (len(label) < 5 or url in links or path.scheme != "https"
                or path.netloc != urlsplit(base).netloc or path.query or path.fragment
                or not re.fullmatch(allowed, path.path)):
            continue
        if source in {"中国新闻网", "上海证券报"} and not _RELEVANT.search(label):
            continue
        if re.search(r"学子获|候选人|纪念币|招聘|公开选调|图片新闻|会见|出席.{0,30}视频会", label):
            continue
        if source == "中国新闻网":
            label = label.split("  ")[0]
        # Only use a date from the same item, never a global page timestamp.
        context = a.xpath("ancestor::*[self::dd or self::li or self::td][1]/span/text()")
        stamp = _date(" ".join(context))
        if source == "中国新闻网":
            stamp = _date(path.path)
        links[url] = (label, stamp)
    if source == "中国新闻网":
        links = dict(sorted(links.items(), key=lambda pair: pair[1][1] or date.min, reverse=True))
    return list(links.items())[:limit]


def _details(root, selector, title, stamp):
    if selector == "cnstock":
        # Server-rendered page data supplies an absolute publication date.
        data = json.loads(root.xpath("string(//script[@id='__NEXT_DATA__'])"))
        article = data["props"]["pageProps"]["data"]
        title = _tidy(article.get("title") or article["name"])
        stamp = _date(article["pubTime"])
        body = html.fragment_fromstring(article["textInfo"]["content"], create_parent="div")
    else:
        stamp = _date(root.xpath('string(//meta[@name="PubDate"]/@content)')) or stamp
        title = _tidy(root.xpath('string(//meta[@name="ArticleTitle"]/@content)')) or title
        if selector == "detail-content":
            stamp = _date(" ".join(root.xpath('//div[@class="detail-info"]/span/text()')[-1:])) or stamp
        if selector == "left_zw":
            title = _tidy(root.xpath("string(//h1)")) or title
        candidates = root.xpath("//*[contains(concat(' ',normalize-space(@class),' '),$name)]",
                                name=f" {selector} ")
        if not candidates or not stamp:
            return title, stamp, []
        body = candidates[0]
    for node in body.xpath(".//script|.//style|.//noscript|.//table"):
        node.drop_tree()
    paragraphs = [_tidy(n.text_content()) for n in body.xpath(".//p|.//div[not(p or div)]")]
    if not paragraphs:
        paragraphs = [_tidy(body.text_content())]
    return title, stamp, [s for s in paragraphs if s]


def _brief(title, paragraphs):
    """Select one self-contained fact. Never join separate fragments or invent a number."""
    candidates = []
    terms = set(re.findall(r"(?=([\u4e00-\u9fff]{2}|[A-Z]{2,4}))", title))
    for i, p in enumerate(paragraphs[:9]):
        p = re.sub(r"^(?:中新[网社][^。]{0,20}?日电\s*(?:[(（][^）)]{2,10}[）)])?|[一二三四五六七八九十]+、|\d+(?:、|\.(?!\d)))\s*", "", p)
        # If the lead describes multiple contracts, keep the total and its
        # modifiers intact rather than picking a later, unrelated deal.
        if i < 3 and re.search(r"合同|大单|订单",title):
            total = re.search(r"(?:[一二三四五六七八九十两\d]+项)?合同(?:含税)?(?:总)?金额(?:合计)?(?:约为|约|为)?[\d.]+[亿万]元",p)
            if total and len(total.group())<=50 and not re.search(r"历史|去年|此前|往年|取消|解除|终止|未签|拟签|尚未",p):
                return total.group()+"。"
        for j, sentence in enumerate(re.findall(r"[^。；！？]+[。；！？]?", p)[:6]):
            if sentence.endswith("？"):
                continue
            text = sentence.strip(" 。；！")
            if not (15 <= len(text) <= 76) or text in title or title in text:
                continue
            if re.search(r"^(?:来源|责任编辑|（完）|图为|附件|原标题|点击|详见|未经|记者|◎|如何|图片|\(|（[一二三四五六七八九十]+）)|：$|免责声明|二维码|著作权|下载|咨询电话|版权所有|网站截图|参加会谈|参加会议|启动现场|图源|的通知$|附注| 卓创资讯", text):
                continue
            if any(text.count(left) != text.count(right) for left, right in ["“”", "（）", "《》", "()"]):
                continue
            if not re.search(r"[，。；！？：、%]|增持|减持|解禁|安排|签署|回购|披露|投产|加大|稳定|立案|上市|分红", text):
                continue
            overlap = sum(word in text for word in terms)
            score = min(5, overlap) + max(0, 3-i) - min(j, 2)
            if _CODE.search(text):
                score += 5
            if re.search(r"同比|环比|利率|亿元|万股|\d%|上调|下调|万元", text):
                score += 2
            if re.search(r"明确|要求|自.{2,15}起|执行|施行|推动|支持|加强|规定|取消|实施|发布|签订|公告|上市|依法|立案|拟|稳定|落实|完善|增长|下降", text):
                score += 2
            if re.search(r"^(?:此外|他|该|这|其|上述|对此|而|不过|从中|届时|同时|其中|据悉|二是|三是|四是|记者|同日)|该公司|公司净利润|根据公告|此前|还披露|主持了|出席会议",text):
                score -= 4
            if re.search(r"下一步|稳市|增量政策|回购增持|主要内容|查询服务|加强.*备案|增持力度|公平竞争", text):
                score += 4
            if re.search(r"罚没|总产量|全国固定资产投资|截至发稿|同比下降|涨幅超过|每股收益|深成指",text):
                score += 3
            if len(text) > 61:
                score -= 1
            candidates.append((score, text))
    if not candidates:
        return ""
    return max(candidates, key=lambda x:x[0])[1]+"。"


def _code(title, paragraphs):
    # Avoid mistaking dates, numeric amounts and postal codes for A-share IDs.
    head = title+" "+" ".join(paragraphs[:4])[:700]
    for match in _CODE.finditer(head):
        prefix, suffix = head[:match.start()], head[match.end():]
        if (not prefix and re.match(r"[，：,！! ]", suffix)
                or re.search(r"(?:[（(]|股票代码[：: ]*|证券代码[：: ]*|[Ss][HhZz]|[Bb][Jj])$", prefix)
                and re.match(r"[）)\s，,。；;]|\.(?:SH|SZ|BJ)|$",suffix)):
            return match.group()
    return ""


def _publisher(feed, today, deadline, max_age):
    source, _, _, _, selector, _ = feed
    output = []
    try:
        links = _links(feed)
    except Exception as exc:
        _LOG.warning("%s list failed: %s", source, exc)
        return output
    for url, (title, stamp) in links:
        if monotonic() >= deadline:
            break
        if stamp and not timedelta() <= today - stamp <= max_age:
            continue
        try:
            title, stamp, paragraphs = _details(_fetch(url), selector, title, stamp)
            if not stamp or not timedelta() <= today - stamp <= max_age or not paragraphs:
                continue
            summary = _brief(title, paragraphs)
            if not summary or not title or len(title)>175:
                continue
            output.append(dict(title=title, date=stamp.isoformat(), source=source,
                               url=url, summary=summary, code=_code(title, paragraphs)))
        except Exception as exc:
            _LOG.info("%s detail skipped: %s (%s)", source, url, exc)
    if not output:
        _LOG.warning("%s returned no recent articles",source)
    return output


def _collect(feeds, days):
    today, deadline = datetime.now(_CN).date(), monotonic()+69
    with ThreadPoolExecutor(max_workers=len(feeds)) as pool:
        tasks = [pool.submit(_publisher, feed, today, deadline, timedelta(days=days)) for feed in feeds]
        articles = [a for task in tasks for a in task.result()]
    output, seen = [], set()
    for a in sorted(articles,key=lambda record:record["date"], reverse=True):
        key = re.sub(r"\W+","",a["title"])
        if key and key not in seen:
            seen.add(key)
            output.append(a)
    return output[:50]


def policies():
    """Capital-market regulation, monetary policy and mainland economic releases."""
    return _collect(_POLICY,35)


def news():
    """Recent stock, company and economy coverage from mainland financial media."""
    return _collect(_NEWS,7)
