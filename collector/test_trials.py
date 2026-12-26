"""Offline, synthetic bars for point-in-time and settlement invariants."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
import json
from unittest import TestCase
from unittest.mock import patch

import trials


class TrialTests(TestCase):
    def setUp(self):
        self.fri = datetime(2026, 12, 25, 15, 10, tzinfo=trials.CN)
        self.code = '000665'
        self.days = [self.fri + timedelta(days=n) for n in range(-28, 50)
                     if (self.fri + timedelta(days=n)).weekday() < 5]

    def bars(self, close=101, after=()):
        closes = [100] * 20 + [close] + list(after)
        return [[d.date().isoformat(), p, p, p, p, 1000] for d, p in zip(self.days, closes)]

    def start(self, close=101):
        return trials.refresh([], {self.code: self.bars(close)}, self.fri)

    def test_strict_closing_extremes_and_fixed_universe(self):
        up = self.bars()
        up[-2][2] = 150  # Intraday extreme is not the closing level.
        series = {self.code: up, '601111': self.bars(99), '601857': self.bars(100),
                  '600000': self.bars(120)}
        ledger = trials.refresh([], series, self.fri)
        self.assertEqual(len(ledger), 2)
        self.assertEqual(ledger[0], dict(code=self.code, date='2026-12-25',
                                        created='2026-12-25T15:10+08:00', rule='high20',
                                        direction='up', base=101, level=100, results={}, hit=None))
        self.assertEqual((ledger[1]['rule'], ledger[1]['direction']), ('low20', 'down'))
        self.assertEqual(ledger, trials.refresh(json.loads(json.dumps(ledger)), series, self.fri))
        # Older crossings must not be backfilled.
        self.assertEqual([], trials.refresh([], {self.code: self.bars(101, [100])}, self.days[21]))

    def test_fresh_window_and_no_incomplete_quotes(self):
        series = {self.code: self.bars()}
        saturday = self.fri + timedelta(days=1)
        pre_open = self.fri.replace(hour=9, minute=14) + timedelta(days=3)
        for now in (saturday, saturday + timedelta(days=1), pre_open.astimezone(timezone.utc)):
            self.assertEqual(len(trials.refresh([], series, now)), 1)
        for now in (pre_open + timedelta(minutes=1), self.days[21], self.days[22]):
            self.assertEqual(trials.refresh([], series, now), [])
        with self.assertLogs(level='WARNING'):
            self.assertEqual(trials.refresh([], series, self.fri - timedelta(seconds=1)), [])
            self.assertEqual(trials.refresh([], {self.code: self.bars()[:-1]}, self.fri), [])

    def test_immutable_observations_no_overlap_and_flat_is_a_miss(self):
        original = self.start()
        backup = deepcopy(original)
        # A new low before the fifth bar is not a second observation.
        early = trials.refresh(original, {self.code: self.bars(101, [90])}, self.days[21])
        self.assertEqual(original, backup)
        self.assertEqual(len(early), 1)
        self.assertEqual(early[0]['results'], {'1': {'date': '2026-12-28', 'close': 90}})
        self.assertIsNone(early[0]['hit'])
        for base, fifth, expected in ((101, 102, True), (101, 101, False), (101, 99, False),
                                      (99, 100, False), (99, 99, False), (99, 98, True)):
            rows = self.bars(base, [90, 100, 100, 100, fifth] + [100] * 15)
            ledger = trials.refresh(self.start(base), {self.code: rows}, self.days[40])
            self.assertEqual(len(ledger), 1)
            self.assertIs(ledger[0]['hit'], expected)
            self.assertEqual(ledger[0]['results']['5']['close'], fifth)
            self.assertEqual(ledger[0]['results']['20'], {'date': rows[-1][0], 'close': 100})
            self.assertEqual(ledger[0]['base'], base)
            self.assertEqual(ledger[0]['created'], original[0]['created'])
        fifth_high = self.bars(101, [100] * 4 + [103])
        ledger = trials.refresh(original, {self.code: fifth_high}, self.days[25])
        self.assertEqual(len(ledger), 2)
        self.assertEqual(ledger[0]['date'], fifth_high[-1][0])
        self.assertTrue(ledger[1]['hit'])

    def test_gaps_revisions_and_retention(self):
        ledger = self.start()
        self.assertEqual(trials.refresh(ledger, {}, self.days[25]), ledger)
        rows = self.bars(101, [102] * 6)
        del rows[21]  # No bar on Monday. First observable close is Tuesday.
        series = {self.code: rows}
        seen = trials.refresh(ledger, series, self.days[26])
        self.assertEqual(seen[0]['results']['1']['date'], '2026-12-29')
        self.assertEqual(seen[0]['results']['5']['date'], rows[-1][0])
        # An edited quote must not alter history or shift later observations.
        for index in (20, 21, 25):
            revised = self.bars(101, [102] * 21)
            del revised[21]
            revised[index][1:5] = [99] * 4
            self.assertEqual(trials.refresh(seen, {self.code: revised}, self.days[41]), seen)
        with patch.object(trials, 'LIMIT', 1):
            truncated = trials.refresh(seen, {'601111': self.bars(99, [98] * 5 + [97])}, self.days[26])
            self.assertEqual([t['code'] for t in truncated], ['601111'])
