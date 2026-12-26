"""Protect the byte-range reader and the ordinary public JSON contract."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from build import opening, write, LIMITS


class ReaderTest(unittest.TestCase):
    def sample(self, size):
        rows = [dict(kind=k, date='2026-01-01', title=k+str(i), summary='摘录📈'*size,
                     source='示例', url='https://example.org/'+str(i))
                for k in LIMITS for i in range(10)]
        return dict(version=1, updated='2026-01-01T22:00+08:00', items=rows,
                    market=dict(day='2025-12-31', quotes={
                        'a':[103,3],'b':[101,1],'c':[95,-5],'d':[100,0]}))

    def test_readers(self):
        for length in (3,110):
            sample=self.sample(length)
            sample['opening']=opening(sample)
            with TemporaryDirectory() as d:
                output=Path(d)/'data.json'
                write(sample,output)
                raw=output.read_bytes()
            self.assertEqual(json.loads(raw),sample)
            line,tail=raw[:32768].split(b'\n',1)
            self.assertTrue(line.endswith(b','))
            header=json.loads(line[:-1]+b'}')
            self.assertEqual(json.loads(raw.split(b'\n],\n',1)[0]+b']}')['items'],sample['items'])
            x=header['opening']
            self.assertEqual((x['n'],x['up'],x['down'],x['median']),(4,2,1,0.5))
            self.assertEqual({r['kind'] for r in x['items']},set(LIMITS))
            self.assertTrue(all(r in sample['items'] for r in x['items']))
            self.assertLessEqual(len(x['items']),24)
            self.assertNotIn('market',header)

    def test_no_exchange_data(self):
        self.assertEqual(opening(dict(items=[])),{'items':[]})
