"""Small synthetic exchanges exercise the close collector without network calls."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
import unittest
from unittest.mock import patch

import build
import market_close as m


class BroadMarketTests(unittest.TestCase):
    def setUp(self):
        floor = patch.object(m, 'MINIMUM', {'SH': 1, 'SZ': 1, 'BJ': 1})
        floor.start()
        self.addCleanup(floor.stop)
        self.now = datetime(2026, 12, 25, 15, 10, tzinfo=m.CN)
        self.days = [(self.now.date() - timedelta(days=i)).isoformat()
                     for i in reversed(range(45))
                     if (self.now.date() - timedelta(days=i)).weekday() < 5]
        self.day = self.days[-1]
        self.codes = ['600001', '600002', '920001', '920002', '302132']
        self.codes += [f'{i:06d}' for i in range(1, 201)]
        self.rows = {c: {'SECURITY_NAME_ABBR': '甲公司', 'BOARD_NAME': '化工',
                         'CHANGE_RATE': 5, 'CLOSE_PRICE': Decimal('10.50'),
                         'TOTAL_MARKET_CAP': Decimal('123456789.5'),
                         'PE_TTM': Decimal('-3.125'), 'PB_MRQ': None} for c in self.codes}
        self.prices = {c: ['', '', '10', '10.50', '11', '9', '', '', '1000', '10200.90']
                       + ['']*20 + [self.day, '15:00:00'] for c in self.codes}
        self.old = dict(day=self.days[-2], days=self.days[-21:-1],
                        names={c: '曾用名' for c in self.codes},
                        groups={'旧行业': self.codes[:]}, missing={},
                        quotes={c: [1000, 1, 10000, 1000, None, None, None] for c in self.codes},
                        traces={c: list(range(981, 1001)) for c in self.codes})

    def refresh(self, previous=True, now=None):
        with patch.object(m, '_valuation', return_value=self.rows), \
                patch.object(m, '_prices', return_value=self.prices), \
                patch.object(m, '_seed', return_value=self.old):
            return m.refresh(self.old if previous else None, now or self.now, {'days': self.days})

    def test_seed_to_new_day_and_whole_units(self):
        updated = self.refresh(previous=False, now=self.now.astimezone(timezone.utc))
        self.assertEqual(updated['day'], self.day)
        self.assertEqual(updated['quotes']['302132'], [1050, 5, 10201, 1000, 123456790, -3.13, None])
        self.assertEqual(updated['names']['920001'], '甲公司')
        self.assertEqual(updated['traces']['600001'], list(range(982, 1001)) + [1050])
        self.assertEqual(updated['groups']['化工'], sorted(self.codes))
        self.assertEqual(self.old['traces']['600001'][-1], 1000)
        with TemporaryDirectory() as d:
            path = Path(d)/'feed.json'
            build.write({'items': [{'kind': 'news'}], 'market': updated}, path)
            self.assertEqual(json.loads(path.read_bytes())['market'], updated)

    def test_listing_and_gap_are_not_backfilled(self):
        self.rows['301001'] = self.rows['000001']
        self.prices['301001'] = self.prices['000001']
        self.old['days'] = self.days[-22:-2]
        self.old['day'] = self.old['days'][-1]
        updated = self.refresh()
        self.assertEqual(updated['traces']['301001'], [None]*19 + [1050])
        self.assertEqual(updated['traces']['000001'][-3:], [1000, None, 1050])

    def test_intraday_and_stale_calendar(self):
        with self.assertLogs(level='WARNING'):
            self.assertIs(self.refresh(now=self.now - timedelta(seconds=1)), self.old)
        with patch.object(m, '_valuation') as fetch:
            self.assertIs(m.refresh(self.old, self.now, {'days': self.days[:-1]}), self.old)
            self.assertIs(m.refresh(self.old, self.now, {'days': self.days[:-2]}), self.old)
            fetch.assert_not_called()

    def test_suspension_and_failed_verification_omit_prices(self):
        self.prices['600001'][8:10] = ['0', '0']
        self.rows['600001']['CHANGE_RATE'] = 0
        self.rows['000002']['CLOSE_PRICE'] = Decimal('10.51')
        new = self.refresh()
        self.assertEqual(new['missing'], {'600001': m.NO_TRADE, '000002': m.PENDING})
        for c in new['missing']:
            self.assertNotIn(c, new['quotes'])
            self.assertIsNone(new['traces'][c][-1])
        self.assertIs(m._previous(new, self.day), new)

    def test_stale_or_bad_fields(self):
        vals = self.prices['000001']
        row = self.rows['000001']
        for index, bad in [(2, '9'), (3, '10.51'), (8, 'NaN'), (9, '0'), (9, 'Infinity'),
                           (30, self.days[-2]), (31, '14:59:59'), (31, '25:90:00')]:
            values = vals[:]
            values[index] = bad
            self.assertEqual(m._quote(self.day, row, values), m.PENDING)
        self.assertIsNone(m._optional('Infinity'))

    def test_partial_market_is_never_published(self):
        with self.assertLogs(level='WARNING'):
            self.prices.pop('600001')
            self.assertIs(self.refresh(), self.old)
            self.rows.pop('600001')
            self.assertIs(self.refresh(), self.old)
        with self.assertRaises(ValueError):
            m._sina(['sh600001', 'sh600002'], b'var hq_str_sh600001="";')

    def test_multiple_disagreements_keep_prior(self):
        for c in ('000001', '000002'):
            self.rows[c]['CHANGE_RATE'] = 4
        with self.assertLogs(level='WARNING'):
            self.assertIs(self.refresh(), self.old)

    def test_missing_page_wrong_exchange_injection_and_date(self):
        clean = dict(SECURITY_CODE='000001', SECUCODE='000001.SZ', TRADE_DATE=self.day+' 00:00:00',
                     BOARD_NAME='软件', SECURITY_NAME_ABBR='公司')
        file = dict(success=True, result=dict(pages=1, count=1, data=[clean]))
        self.assertEqual(m._rows(self.day, json.dumps(file)), {'000001': clean})
        for k, value in [('SECUCODE', '000001.SH'), ('TRADE_DATE', '2000-01-01 00:00:00'),
                         ('SECURITY_NAME_ABBR', '<b>'), ('BOARD_NAME', ' ')]:
            bad = deepcopy(file)
            bad['result']['data'][0][k] = value
            with self.assertRaises(ValueError):
                m._rows(self.day, json.dumps(bad))
        file['result']['pages'] += 1
        with self.assertRaises(ValueError):
            m._rows(self.day, json.dumps(file))

    def test_network_stalls_and_corrupt_old_market(self):
        gate = Event()
        try:
            with patch.object(m, '_valuation', side_effect=lambda d: gate.wait(1)), \
                 patch.object(m, 'BUDGET', .008), self.assertLogs(level='WARNING'):
                self.assertIs(m.refresh(self.old, self.now, {'days': self.days}), self.old)
        finally:
            gate.set()
        with self.assertLogs(level='WARNING'):
            self.assertIsNone(m._previous(self.old, self.days[-3]))
            self.old['traces']['600001'][-1] = 500
            self.assertIsNone(m._previous(self.old, self.day))
