"""The morning brief never includes stories first collected after the cutoff."""
import unittest
from datetime import datetime
from build import morning_edition, CN


class EditionTest(unittest.TestCase):
    day = datetime(2026, 12, 26, 8, 20, tzinfo=CN)
    news = {'status': {'world': {'fetched': 1}}, 'items': [
        {'kind': 'news', 'date': '2026-12-26'},
        {'kind': 'world', 'date': '2026-12-25'},
        {'kind': 'world', 'date': '2026-12-24'}
    ]}

    def test_calendar_and_cutoff(self):
        first = morning_edition({}, self.news, self.day)
        self.assertEqual(first['items'], self.news['items'][1:2])
        self.assertEqual(first['asOf'], '2026-12-26T08:20+08:00')
        prior = {'morning': first}
        for hour in (9, 12, 16, 22):
            self.assertEqual(morning_edition(prior, {}, self.day.replace(hour=hour)), first)
        self.assertIsNone(morning_edition(prior, self.news, self.day.replace(day=27)))
        self.assertIsNone(morning_edition({}, self.news, self.day.replace(hour=12)))
        self.assertIsNone(morning_edition({}, {'status': {'world': {'fetched': 0}}}, self.day))
