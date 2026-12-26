"""Offline regression tests for unadjusted A-share daily bars."""
from datetime import datetime, timedelta, timezone
from threading import Event
import unittest
from unittest.mock import patch

import equities as eq


class EquitiesTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 25, 15, 10, tzinfo=eq.CN)
        self.days = [(self.now.date() - timedelta(days=i)).isoformat()
                     for i in reversed(range(175))
                     if (self.now.date() - timedelta(days=i)).weekday() < 5]
        self.today = self.days[-1]
        self.code = '000665'
        self.sina = [{'day': d, 'open': '3.200', 'high': '3.210', 'low': '3.060',
                      'close': '3.070', 'volume': '17760380'} for d in self.days]
        self.qq = [[d, '3.200', '3.070', '3.210', '3.060', '177604.000'] for d in self.days]
        self.batch = [self.sina, {'code': 0, 'data': {'sz000665': {'day': self.qq}}}]
        self.old = {self.code: eq._combine(self.code, *self.batch, self.days[-2])}

    def refresh(self, when=None):
        with patch.object(eq, 'CORE', (self.code,)), \
             patch.object(eq, '_download', return_value={self.code: self.batch}):
            return eq.refresh(self.old, when or self.now, [])

    def fallback(self):
        with self.assertLogs(level='WARNING'):
            self.assertEqual(self.refresh(), self.old)

    def test_limit_order_precision_and_units(self):
        rows = self.refresh()[self.code]
        self.assertEqual([r[0] for r in rows], self.days[-120:])
        self.assertEqual(rows[-1], [self.today, 320, 321, 306, 307, 17760380])
        self.qq[-1][5] = '177604.31'
        self.fallback()
        self.qq[-1][5] = '177604.30'
        self.assertEqual(self.refresh()[self.code], rows)
        for q in self.qq:
            q[5] = '17760380.000'
        star = {'code': 0, 'data': {'sh688981': {'day': self.qq}}}
        self.assertEqual(eq._combine('688981', self.sina, star, self.today), rows)
        self.fallback()  # A non-STAR ticker must not switch to a different unit.

    def test_beijing_cutoff_and_weekend_reuse(self):
        before = (self.now - timedelta(seconds=1)).astimezone(timezone.utc)
        self.assertEqual(self.refresh(before), self.old)
        self.assertEqual(self.refresh(self.now.astimezone(timezone.utc))[self.code][-1][0], self.today)
        self.qq[-1][1] = 'corrupt intraday value'
        self.assertEqual(eq._combine(self.code, *self.batch, self.days[-2]), self.old[self.code])
        self.qq[-1][1] = '3.200'
        already = self.refresh()
        with patch.object(eq, 'CORE', (self.code,)), patch.object(eq, '_download') as get:
            self.assertEqual(eq.refresh(already, self.now + timedelta(days=2), []), already)
            get.assert_not_called()

    def test_bad_values_and_inconsistent_prices(self):
        for value in ['inf', 'NaN', '0', '-0.01', '3.071', '3.08', None]:
            self.qq[-1][2] = value
            self.fallback()
        self.qq[-1][2] = '3.07'
        self.qq[-1][3] = self.sina[-1]['high'] = '3.05'
        self.fallback()

    def test_calendar_gaps_and_stale_series(self):
        self.qq.pop(-8)
        self.fallback()
        self.sina.pop(-8)
        self.fallback()  # Both omit a day from the previous verified series.
        self.qq[-1][0] = self.sina[-1]['day'] = self.days[-2]
        self.fallback()
        del self.sina[-8:]
        del self.qq[-8:]
        self.fallback()

    def test_one_failed_symbol_does_not_stop_another(self):
        with patch.object(eq, 'CORE', (self.code, '601111')), \
             patch.object(eq, '_download', return_value={self.code: self.batch, '601111': [None, None]}), \
             self.assertLogs(level='WARNING'):
            result = eq.refresh({'601111': [['bad']]}, self.now, [])
        self.assertEqual(list(result), [self.code])
        self.assertEqual(result[self.code][-1][0], self.today)

    def test_selects_news_first_without_untrusted_codes(self):
        items = [{'kind': 'notice', 'code': '600363'},
                 {'kind': 'news', 'code': '000665'},
                 {'kind': 'news', 'code': '000826'},
                 {'kind': 'news', 'code': '688171'},
                 {'kind': 'policy', 'code': '300001'}]
        self.assertEqual(eq._codes(items), list(eq.CORE) + ['000826', '688171', '600363'])
        for bad in [None, '000０００', '000826/', 'sh601857', '920002', 600519]:
            self.assertEqual(eq._codes([{'code': bad, 'kind': 'news'}]), list(eq.CORE))
        more = [{'kind': 'notice', 'code': str(600000 + i)} for i in range(50)]
        self.assertEqual(len(eq._codes(more)), len(eq.CORE) + eq.EXTRA)

    def test_download_errors_and_hard_deadline(self):
        release = Event()
        try:
            with patch.object(eq, 'CORE', (self.code,)), \
                 patch.object(eq, '_fetch', side_effect=lambda url: release.wait(2)), \
                 patch.object(eq, 'TIME_BUDGET', 0.03), self.assertLogs(level='WARNING'):
                self.assertEqual(eq.refresh(self.old, self.now, []), self.old)
        finally:
            release.set()
        with patch.object(eq, 'CORE', (self.code,)), \
             patch.object(eq, '_fetch', side_effect=TimeoutError), self.assertLogs(level='WARNING'):
            self.assertEqual(eq.refresh(self.old, self.now, []), self.old)
            self.old[self.code][-1][-1] = False
            self.assertEqual(eq.refresh(self.old, self.now, []), {})


if __name__ == '__main__':
    unittest.main()
