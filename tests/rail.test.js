import { test } from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/assets/iv-rail.json' with { type:'json' };
import { legs } from '../src/data/tripData.js';
import { buildRoute, minutesAt, position, readReport } from '../src/data/rail.js';

const clock = m => new Date(m * 60000).toISOString().slice(11,16);
for (const leg of legs.filter(l => l.mode === 'rail')) {
  test(leg.name + ' follows the booked section in IST', () => {
    const route = buildRoute(data.routes[leg.id]);
    const { calls, points, start, end, km } = route;
    assert.equal(route.number,leg.number);
    assert.equal(calls[0].code,leg.dep[1]);
    assert.equal(calls.at(-1).code,leg.arr[1]);
    assert.equal(clock(start),leg.dep[2]);
    assert.equal(clock(end),leg.arr[2]);
    assert.equal(route.date,new Date(Date.UTC(2027,0,22+leg.dayIndex)).toISOString().slice(0,10));
    assert.equal(minutesAt(route,Date.parse(route.date+'T'+leg.dep[2]+':00+05:30')),start);
    assert.ok(points.every(([lat,lng])=>lat>8 && lat<31 && lng>70 && lng<82));
    assert.ok(km > 600 && km < 3000);
    let last = 0;
    for(let time=start;time<=end;time++) {
      const p = position(route,time);
      assert.ok(p.km >= last && p.km<=km);
      assert.ok(p.point.every(Number.isFinite));
      assert.ok(p.speed>=0 && p.speed<160);
      last=p.km;
    }
    for(const stop of calls.slice(1,-1)) {
      const p = position(route,stop.arr);
      assert.equal(p.speed,0);
      assert.deepEqual(p.point,points[stop.index]);
    }
    assert.equal(position(route,end).km,km);
  });
}
test('Latest real call anchors the estimate, with guards against stale or misleading data',()=>{
  const r=buildRoute(data.routes.himsagar);
  const now=r.midnight+(r.start+32)*60000;
  const dataRow={train_number:'16317',start_date:r.date,lastUpdateIsoDate:new Date(now).toISOString(),
    curStn:'KTYM',days_schedule:[{station_code:'KTYM',actual_departure_tm:(now-120000)/1000,departed:true}]};
  const report=readReport({data:dataRow},r,now);
  assert.equal(report.delay,30);
  assert.equal(report.stop.code,'KTYM');
  assert.equal(readReport({...dataRow,cancelled:true},r,now).cancelled,true);
  for(const overrides of [{train_number:'14088'},{start_date:'2027-01-15'},{eta:true},{days_schedule:[]},
    {lastUpdateIsoDate:new Date(now-31*60000).toISOString()},
    {days_schedule:[{...dataRow.days_schedule[0],source:'eta'}]},
    {days_schedule:[{...dataRow.days_schedule[0],actual_departure_tm:now+60000}]}]) {
    assert.throws(()=>readReport({...dataRow,...overrides},r,now));
  }
});
