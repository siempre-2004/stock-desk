'use strict';
const assert=require('node:assert/strict');
require('../calendar/schedule.js');
const {events,local,filter,ics}=DeskCalendar;
const today=Date.parse('2026-12-26T18:10:00Z');
assert.equal(events.length,96);
assert.equal(new Set(events.map(x=>x.id)).size,96);
assert.equal(filter({region:'中国'},today).length,2);
assert.equal(filter({topic:'利率',month:'2027-10',region:'美国'},today).length,0);
assert.equal(filter({topic:'就业',region:'美国'},today).length,12);
assert.equal(filter({topic:'能源'},today).length,43);
assert.equal(filter({topic:'物价',region:'美国'},today).length,24);
assert.equal(filter({topic:'利率'},today).length,15);
for(const [key,day,time] of [
 ['profit-2026-12-27','2026-12-27','09:30'],
 ['jobs-2027-03-05','2027-03-05','21:30'],
 ['fed-2027-03-17','2027-03-18','02:00'],
 ['ecb-2027-03-18','2027-03-18','21:15'],
 ['ecb-2027-04-29','2027-04-29','20:15'],
 ['crude-2027-01-21','2027-01-22','01:00'],
 ['crude-2027-07-08','2027-07-09','00:00'],
 ['fed-2027-11-17','2027-11-18','03:00'],
 ['cpi-2027-11-10','2027-11-10','21:30'],
 ['opec-2027-06-06','2027-06-06','待定']
]){
 const e=events.find(r=>r.id===key);
 assert.deepEqual([e.date,e.time],[day,time]);
}
assert.deepEqual(local(today),['2026-12-27','02:10']);
assert.equal(filter({when:'past'},events[0].until).length,1);
assert.equal(filter({when:'next'},events.at(-1).until).length,0);
assert.ok(events.every((e,i)=>!i||events[i-1].at<=e.at));
const bulk=ics(events,today);
assert.equal((bulk.match(/BEGIN:VEVENT/g)||[]).length,96);
for(const line of bulk.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
const unfolded=bulk.replace(/\r\n /g,'');
assert.ok(unfolded.includes('DTSTART;VALUE=DATE:20270606'));
assert.ok(unfolded.includes('DTSTART:20270127T190000Z'));
for(const e of events)assert.ok(unfolded.includes('URL:'+e.url+'\r\n'));
console.log('96 scheduled releases, Beijing time across DST boundaries, regional filters and iCalendar verified.');
