"""The fixture is dated and immutable. No public endpoints are needed."""
import gzip
import json
import unittest
from datetime import datetime
from unittest.mock import patch
import capital as c


class TestCapital(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sample=json.loads(gzip.decompress(c.SEED.read_bytes()))
        cls.days=cls.sample['days']
        cls.row=dict(DATE='2026-12-24',SCODE='000665',MARKET='融资融券_深证',
                     RZYE=200,RZMRE=35,RZCHE=60,RZJME=-25,RQYL=101,RQYE=499.83,
                     RQMCL=22,RQCHL=7,RZJME5D=None,RZRQYE=699.83)

    def test_snapshot(self):
        x=self.sample
        self.assertEqual(x['marginDay'],'2026-12-24')
        self.assertEqual(len(x['margin']),3897)
        self.assertEqual(x['margin']['000665'],[1803125,2945536,133582921,287100,915849,79700,100,-6129923])
        self.assertEqual(len(x['blocks']),238)
        self.assertEqual(sum(r[2] for r in x['blocks']),551)
        self.assertEqual(len(set(r[1] for r in x['blocks'])),148)

    def test_margin_amounts(self):
        with patch.object(c,'MINIMUM',{'深证':1}):
            day='2026-12-24'
            result=c._margin(day,[self.row])['margin']['000665']
            self.assertEqual(result,[35,60,200,101,499.83,22,7,None])
            for bad in [{'MARKET':'融资融券_北证'},{'RZJME':2},{'DATE':'2026-12-25'},{'RQYE':12}]:
                with self.assertRaises(ValueError):
                    c._margin(day,[dict(self.row,**bad)])
            with self.assertRaises(ValueError):
                c._margin(day,[self.row,self.row])

    def test_partial_exchange(self):
        with self.assertRaises(ValueError):
            c._margin('2026-12-24',[self.row])

    def test_blocks(self):
        r=dict(SECURITY_CODE='000007',SECUCODE='000007.SZ',TRADE_DATE=self.days[-1],VOLUME=18,
               DEAL_AMT=144,DEAL_NUM=2,AVERAGE_PRICE=8,CLOSE_PRICE=10,PREMIUM_RATIO=-.2)
        self.assertEqual(c._blocks(self.days[-1:],[r])['blocks'],[[0,'000007',2,180000,1440000,8,10]])
        for days,rows in [(self.days,[r]),(self.days[-1:],[r,r]),(self.days[-1:],[dict(r,PREMIUM_RATIO=.2)])]:
            with self.assertRaises(ValueError):
                c._blocks(days,rows)

    def test_batch_rollback(self):
        with patch.object(c,'_pages',side_effect=TimeoutError):
            self.assertEqual(c._update(self.sample,self.days),self.sample)
        with patch.object(c,'_pages',return_value=[]),patch.object(c,'_margin',return_value={'marginDay':self.days[-1],'margin':{'000665':[]}}):
            result=c._update(self.sample,self.days)
            self.assertEqual(result['marginDay'],self.days[-1])
            self.assertEqual(self.sample['blocks'],result['blocks'])

    def test_preclose(self):
        now=datetime(2026,12,25,16,tzinfo=c.CN)
        with self.assertLogs(level='WARNING'):
            self.assertIsNone(c.refresh(None,now,{'days':self.days}))


if __name__=='__main__':
    unittest.main()
