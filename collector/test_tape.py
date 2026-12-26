import json
from datetime import datetime
import unittest
from unittest.mock import patch

import tape


class TestTape(unittest.TestCase):
    def setUp(self):
        self.days = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']
        self.details = [dict(TRADE_DATE=day+' 00:00:00', SECUCODE='000158.SZ',
                             SECURITY_CODE='000158', SECURITY_NAME_ABBR='示例公司',
                             SECURITY_TYPE_CODE='058001001', TRADE_ID=i,
                             EXPLANATION='单日换手率', BILLBOARD_BUY_AMT=20.09,
                             BILLBOARD_SELL_AMT=13.02, BILLBOARD_NET_AMT=7.07)
                        for i,day in enumerate(self.days)]
        self.inst = [dict(r, BUY_AMT=4.50, SELL_AMT=2.25, NET_BUY_AMT=2.25)
                     for r in self.details]

    def test_same_company_different_reasons(self):
        extra = dict(self.details[-1], TRADE_ID=101, EXPLANATION='区间汇总')
        x = tape._assemble(self.days, self.details+[extra], self.inst)
        self.assertEqual(len(x['rows']), 6)
        self.assertEqual(x['rows'][0]['net'], 7.07)
        by_reason = {r['reason']:r for r in x['rows'] if r['day']==self.days[-1]}
        self.assertEqual(by_reason['单日换手率']['inst'][2], 2.25)
        self.assertNotIn('inst', by_reason['区间汇总'])

    def test_incomplete_disclosure(self):
        self.details[0]['BILLBOARD_SELL_AMT'] = None
        self.details[1]['BILLBOARD_NET_AMT'] = 7.08
        x = tape._assemble(self.days, self.details, self.inst)
        self.assertIsNone(x['rows'][0]['net'])
        self.assertIsNone(x['rows'][1]['net'])
        self.assertEqual(x['rows'][1]['sell'], 13.02)

    def test_reject_bad_join(self):
        for records in (self.details[:-1], self.details+self.details[:1],
                        [*self.details[:-1],dict(self.details[-1],SECUCODE='000158.SH')],
                        [*self.details[:-1],dict(self.details[-1],SECURITY_TYPE_CODE='060')]):
            with self.assertRaises(ValueError):
                tape._assemble(self.days, records, self.inst)
        with self.assertRaises(ValueError):
            tape._assemble(self.days, self.details, self.inst+self.inst[:1])

    def test_retain_previous(self):
        old = dict(day=self.days[-2],rows=[{}])
        now = datetime(2026,12,25,16,17,tzinfo=tape.CN)
        with patch('tape._collect',side_effect=TimeoutError()) as collect, self.assertLogs(level='WARNING'):
            self.assertIs(tape.refresh(old, now, {'days':self.days}), old)
            collect.assert_not_called()
            self.assertIs(tape.refresh(old, now.replace(hour=22), {'days':self.days}),old)
            collect.assert_called_once_with(self.days)

    def test_snapshot_integrity(self):
        data = json.loads(tape.SEED.read_bytes())
        rows = data['rows']
        self.assertEqual(data['day'],data['days'][-1])
        self.assertEqual(len(data['days']),5)
        self.assertEqual({r['day'] for r in rows},set(data['days']))
        self.assertEqual(len(rows),len({(r['day'],r['code'],r['reason']) for r in rows}))
        for r in rows:
            for buy,sell,net in [(r['buy'],r['sell'],r['net']),r.get('inst',[None]*3)]:
                if net is not None:
                    self.assertEqual(tape._amt(buy)-tape._amt(sell),tape._amt(net))


if __name__ == '__main__':
    unittest.main()
