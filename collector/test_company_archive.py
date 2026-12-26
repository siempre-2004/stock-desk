import unittest
from datetime import datetime
import build


class ArchiveTests(unittest.TestCase):
    now = datetime(2026, 12, 26, 16, tzinfo=build.CN)
    def row(self, title, day, **extras):
        return dict({'date':day, 'title':title, 'code':'000665', 'source':'测试',
                     'url':'https://example.com/doc/'+title}, **extras)

    def test_digest_window_is_independent(self):
        rows = [self.row('current','2026-12-26'), self.row('older','2026-11-20'),
                self.row('early','2026-09-01'), self.row('future','2026-12-27')]
        news = {'notice':rows}
        self.assertEqual(len(build.company_archive({},news,self.now.date())),2)
        digest = build.merge({}, news, self.now)
        self.assertEqual([r['title'] for r in digest['items']],['current'])

    def test_keeps_previous_extract_and_limits_history(self):
        rows = [self.row(str(i),'2026-11-20') for i in range(10)]
        older = build.company_archive({}, {'news':[dict(rows[0],summary='已获取正文摘录')]},self.now.date())
        out = build.company_archive({'companyItems':older}, {'news':rows},self.now.date())
        self.assertEqual(len(out),8)
        self.assertEqual(out[0]['summary'],'已获取正文摘录')
        self.assertEqual(out,build.company_archive({'companyItems':out},{},self.now.date()))

    def test_does_not_accept_unassigned_or_bad_links(self):
        rows = [self.row('unknown','2026-12-24',code=''),self.row('invalid','2026-12-24',url='javascript:void(0)')]
        self.assertEqual(build.company_archive({}, {'news':rows},self.now.date()),[])

