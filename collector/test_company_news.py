"""Network-free tests of the issuer-specific article feeds."""
from datetime import date, timedelta
import json
from threading import Event
from time import monotonic
import unittest
from unittest.mock import patch

import company_news as cn


TODAY = date(2026, 12, 26)
ARTICLE = "https://finance.sina.com.cn/roll/2026-12-26/doc-test8.shtml"
FLASH = "https://wap.cj.sina.cn/pc/7x24/12345"


def listing(code, items):
    company = cn.STOCKS[code][0]
    anchors = ''.join(f"{stamp}&nbsp;11:11 <a href='{link}'>{title}</a><br>"
                      for stamp, link, title in items)
    return (f"<title>{company}({code})个股资讯_新浪财经</title>"
            f"<div class='datelist'><ul>{anchors}</ul></div>").encode("gb18030")


def record(**fields):
    row = dict(art_code="AN202612250123456789", title="湖北广电:示例测试公告",
               notice_date="2026-12-26 00:00:00", display_time="2026-12-25 16:22:13",
               codes=[dict(short_name="湖北广电", stock_code="000665")])
    return dict(row, **fields)


def notices(*rows):
    return cn._notices(json.dumps({"data": {"list": rows}}).encode(), ["000665"], TODAY)


class CompanyNewsTests(unittest.TestCase):
    def test_calendar_window(self):
        for delta, expected in ((-1, False), (0, True), (89, True), (90, False)):
            self.assertEqual(cn._recent((TODAY-timedelta(days=delta)).isoformat(), TODAY), expected)
        self.assertFalse(cn._recent("2026-02-31", TODAY))

    def test_airline_and_oil_names(self):
        for title in ("中国航天员", "美国航母", "中国航发", "中国航空工业"):
            self.assertFalse(cn._related("601111", title))
        for title in ("国航开通国际航线", "中国国航公布运营数据", "机场投运，国航发布乘机指南"):
            self.assertTrue(cn._related("601111", title))
        for title in ("中国石油大学", "中国石油化工集团", "中国石油天然气集团"):
            self.assertFalse(cn._related("601857", title))

    def test_headline_identity_date_and_host(self):
        title = "湖北广电示例测试新闻"
        raw = listing("000665", [
            ("2026-12-25", ARTICLE, title), ("2026-12-26", FLASH, "仅涉及同名媒体湖北广电台"),
            ("2026-12-26", ARTICLE + "?redirect=yes", title),
            ("2026-12-26", ARTICLE.replace(".cn/", ".cn.example.org/"), title),
            ("2026-12-26", ARTICLE, title)])
        self.assertFalse(cn._headlines(raw, "601111", TODAY))
        items = cn._headlines(raw, "000665", TODAY)
        self.assertEqual([(i["url"], i["summary"]) for i in items], [(ARTICLE, "")])

    def test_deduplicate_reposts_preferring_verifiable_article(self):
        raw = listing("000665", [
            ("2026-12-26", FLASH, "某公司：拟出售所持湖北广电股份"),
            ("2026-12-26", ARTICLE, "某公司拟减持湖北广电股份")])
        self.assertEqual([r["url"] for r in cn._headlines(raw, "000665", TODAY)], [ARTICLE])

    def test_filing_metadata_and_cross_listing(self):
        listings = [dict(short_name="某债券", stock_code="111111"), *record()["codes"]]
        rows = notices(None, record(codes=[]), record(title="其他公司:消息"),
                       record(art_code="invalid/id"), record(notice_date="2027-01-01"),
                       record(codes=listings), record())
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["date"], "2026-12-26")
        self.assertEqual(rows[0]["code"], "000665")
        self.assertIn("页面发布于 12-25 16:22", rows[0]["summary"])
        self.assertNotIn("正文摘录", rows[0]["summary"])

    def test_filing_excerpt_requires_matching_code_date_and_article_id(self):
        row = notices(record())[0]
        content = "公司拟提交股东会审议本次交易，仍须符合相关条件。"
        data = dict(art_code=record()["art_code"], notice_content="特此公告。"+content+"未完成句子",
                    security=[dict(stock="000665")], notice_date=row["date"])
        def excerpt(**kwargs):
            return cn._excerpt(json.dumps({"data": dict(data, **kwargs)}).encode(), row)
        self.assertTrue(excerpt().startswith("正文摘录 · "+content))
        self.assertFalse(excerpt(security=[dict(stock="601111")]))
        self.assertFalse(excerpt(notice_date="2026-12-25"))
        self.assertFalse(excerpt(art_code="AN202612250123456788"))
        self.assertFalse(excerpt(is_ai_summary=1))

    def test_news_excerpt_requires_matching_title_and_day(self):
        title = "湖北广电示例测试新闻"
        row = cn._headlines(listing("000665", [("2026-12-26", ARTICLE, title)]), "000665", TODAY)[0]
        fact = "湖北广电已发布测试文本，具体内容请核对原文。"
        page = (f"<h1>{title}</h1><span class='date'>2026年12月26日 11:11</span>"
                f"<div id='artibody'><p>{fact}</p></div>")
        self.assertEqual(cn._excerpt(page.encode(), row), fact)
        self.assertFalse(cn._excerpt(page.replace(title, "另一篇文章").encode(), row))
        self.assertFalse(cn._excerpt(page.replace("26日", "25日").encode(), row))

    def test_deadline_preserves_completed_list(self):
        release = Event()
        item = notices(record())[0]
        def index(kind, target, today, fetch):
            if kind == "news":
                release.wait(3)
                return []
            return [item]
        try:
            with patch.object(cn, "DEADLINE", 0.15), patch.object(cn, "_indexes", side_effect=index), \
                 patch.object(cn, "_details", return_value=[]), patch.object(cn, "sleep"):
                start = monotonic()
                self.assertEqual(cn.collect(), {"news": [], "notice": [item]})
                self.assertLess(monotonic()-start, 1)
        finally:
            release.set()


if __name__ == "__main__":
    unittest.main()
