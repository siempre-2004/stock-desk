import unittest
from datetime import datetime,timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
import json

from build import CN, merge, normalize, write


class FeedTest(unittest.TestCase):
    now = datetime(2026,1,18,8,tzinfo=CN)
    base = dict(title='半导体行业动态', source='测试', date='2026-01-18', url='https://example.com/1', summary='芯片')

    def test_links_dates_and_codes(self):
        for edit in [dict(url='javascript:alert(1)'),dict(date='2026-01-19'),dict(date='2026-01-04'),
                     dict(url='https://a:b@example.com/'),dict(title='<script>'),dict(source=None)]:
            self.assertIsNone(normalize(self.base|edit,'news',self.now.date()))
        self.assertIsNone(normalize(self.base,'notice',self.now.date()))

    def test_dedupe_and_readback(self):
        snap=merge({},dict(news=[self.base,self.base,self.base|dict(url='https://example.com/2')]),self.now)
        self.assertEqual(len(snap['items']),1)
        self.assertEqual(snap['items'][0]['sector'],'科技电子')
        with TemporaryDirectory() as d:
            output=Path(d)/'data.json'
            write(snap,output)
            self.assertEqual(json.loads(output.read_text(encoding='utf-8')),snap)

    def test_partial_failure_and_retention(self):
        old=merge({},dict(news=[self.base]),self.now)
        new=self.base|dict(url='https://example.com/n',title='央行货币政策')
        snap=merge(old,dict(policy=[new]),self.now+timedelta(days=1))
        self.assertEqual(len(snap['items']),2)
        self.assertEqual(snap['status']['news']['checked'],old['updated'])
        self.assertEqual(snap['status']['news']['fetched'],0)
        with self.assertRaises(RuntimeError):
            merge(snap,{},self.now)

    def test_preserve_notice_extract(self):
        notice=self.base|dict(code='000001',industry='银行Ⅱ',summary='正文摘录 · 示意')
        old=merge({},dict(notice=[notice]),self.now)
        snap=merge(old,dict(notice=[notice|dict(summary='公告索引',industry='')]),self.now)
        self.assertEqual(snap['items'][0]['summary'],notice['summary'])
        self.assertEqual(snap['items'][0]['sector'],'金融地产')

    def test_skip_notices_already_summarized(self):
        import announcements as ann
        from unittest.mock import patch
        notice=self.base|dict(code='000001',industry='银行Ⅱ',summary='正文摘录 · 示意',source='东方财富',kind='notice')
        with patch.object(ann,'_index',return_value=[notice]),patch.object(ann,'_industries'),patch.object(ann,'_details') as details:
            ann.collect([notice])
            details.assert_not_called()
            ann.collect([])
            details.assert_called_once()
