"""Network-free tests for the all-or-nothing three-index feed."""
from datetime import datetime, timedelta, timezone
from threading import Event
import unittest
from unittest.mock import patch

import indices as ix


class IndexTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 25, 15, 10, tzinfo=ix.CN)
        self.days = [(self.now.date() - timedelta(days=i)).isoformat()
                     for i in reversed(range(49))
                     if (self.now.date() - timedelta(days=i)).weekday() < 5]
        self.batch = {}
        for n, symbol in enumerate(ix.SYMBOLS):
            self.batch[ix.SINA.format(symbol)] = [
                {'day': day, 'close': str(3000 + 100*n + i) + '.005'}
                for i, day in enumerate(self.days)]
            self.batch[ix.TENCENT.format(symbol)] = {'code': 0, 'data': {symbol: {
                'day': [[day, '0', str(3000 + 100*n + i) + ('.010' if i % 2 else '.000')]
                        for i, day in enumerate(self.days)]}}}
        self.old = ix._combine(self.batch, self.days[-2])

    def refresh(self, now=None):
        with patch.object(ix, '_download', return_value=self.batch):
            return ix.refresh(self.old, now or self.now)

    def rejected(self):
        with self.assertLogs(level='WARNING'):
            self.assertIs(self.refresh(), self.old)

    def test_calendar_and_precision(self):
        data = self.refresh()
        self.assertEqual(data['days'], self.days[-31:])
        self.assertEqual(data['closes']['sz399006'][-2:], [3233.01, 3234.00])
        self.assertEqual(data, self.refresh(self.now + timedelta(days=1)))

    def test_cutoff_uses_beijing_time(self):
        before = (self.now - timedelta(seconds=1)).astimezone(timezone.utc)
        self.assertEqual(self.refresh(before), self.old)
        self.assertEqual(self.refresh(self.now.astimezone(timezone.utc))['days'][-1], self.days[-1])
        self.batch[ix.SINA.format('sh000001')][-1]['close'] = 'bad intraday data'
        self.assertEqual(self.refresh(before), self.old)

    def test_mismatch_discards_all_three(self):
        rows = self.batch[ix.SINA.format('sz399001')]
        rows[-1]['close'] = '3134.006'
        self.rejected()
        for bad in ['0', 'NaN', '-1', 'Infinity', None]:
            rows[-1]['close'] = bad
            self.rejected()

    def test_missing_one_day_even_if_both_providers_agree(self):
        self.batch[ix.SINA.format('sh000001')].pop(-8)
        self.batch[ix.TENCENT.format('sh000001')]['data']['sh000001']['day'].pop(-8)
        self.rejected()
        for sym in ix.SYMBOLS[1:]:
            self.batch[ix.SINA.format(sym)].pop(-8)
            self.batch[ix.TENCENT.format(sym)]['data'][sym]['day'].pop(-8)
        self.rejected()

    def test_malformed_calendar(self):
        last = self.batch[ix.SINA.format('sh000001')][-1]
        for bad in ['2026-12-19', '2026-12-24', '2026-02-29', '2026-12-17']:
            last['day'] = bad
            self.rejected()

    def test_incomplete_or_stale_batch(self):
        for sym in ix.SYMBOLS:
            del self.batch[ix.SINA.format(sym)][-2:]
            del self.batch[ix.TENCENT.format(sym)]['data'][sym]['day'][-2:]
        self.rejected()
        with patch.object(ix, '_download', return_value=self.batch), self.assertLogs(level='WARNING'):
            self.assertIsNone(ix.refresh(None, self.now.replace(day=1)))

    def test_network_failure_and_invalid_cache(self):
        with patch.object(ix, '_fetch', side_effect=TimeoutError), self.assertLogs(level='WARNING'):
            self.assertIs(ix.refresh(self.old, self.now), self.old)
            self.assertIsNone(ix.refresh(None, self.now))
            self.old['closes']['sh000001'].pop()
            self.assertIsNone(ix.refresh(self.old, self.now))

    def test_request_deadline(self):
        release = Event()
        try:
            with patch.object(ix, '_fetch', side_effect=lambda url: release.wait(2)), \
                 patch.object(ix, 'TIME_BUDGET', 0.03), self.assertLogs(level='WARNING'):
                self.assertIs(ix.refresh(self.old, self.now), self.old)
        finally:
            release.set()


if __name__ == '__main__':
    unittest.main()
