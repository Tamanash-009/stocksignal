import test from 'node:test';
import assert from 'node:assert/strict';
import {readDemand,examples,fit,analyze,demoCSV,wholeUnitUpperBand} from '../model.mjs';
import {parseCSV,numeric,quantile} from '../csv.mjs';
const data=readDemand(demoCSV());
test('demo has consecutive calendar records',()=>{assert.equal(data.length,77);assert.equal(data[0].date,'2026-06-01')});
test('sorts unsorted consecutive rows',()=>{const a=demoCSV().split('\n');assert.deepEqual(readDemand([a[0],...a.slice(1).reverse()].join('\n')),data)});
test('rejects missing or duplicate date',()=>{const a=demoCSV().split('\n');assert.throws(()=>readDemand([a[0],...a.slice(2,20),a[19],...a.slice(20)].join('\n')),/consecutive/);assert.throws(()=>readDemand([...a.slice(0,20),...a.slice(21)].join('\n')),/consecutive/)});
test('rejects bad calendar dates',()=>assert.throws(()=>readDemand(demoCSV().replace('2026-06-01','2026-02-30')),/calendar/));
test('rejects missing data and negative sales',()=>{assert.throws(()=>readDemand('date,units\n2026-01-01,1'),/28/);assert.throws(()=>readDemand(demoCSV().replace(/,\d+/,',-1')),/nonnegative/)});
test('CSV quotes and BOM',()=>assert.deepEqual(parseCSV('\uFEFFdate,units\r\n"2026-01-01","12"',['date','units']),[{date:'2026-01-01',units:'12'}]));
test('CSV malformed quotes fail',()=>assert.throws(()=>parseCSV('date,units\na,"3',['date','units']),/Unclosed/));
test('features are strict prior observations',()=>{const first=examples(data)[0];assert.equal(first.x[1],data[6].units);assert.equal(first.x[3],data[0].units);assert.equal(first.y,data[7].units)});
test('constant demand learned exactly',()=>{const rows=data.map(r=>({...r,units:15}));const a=analyze(rows);assert.ok(Math.abs(a.point-15)<1e-9);assert.ok(a.mae<1e-9)});
test('fitting follows training data and ignores holdout target',()=>{const s=examples(data),train=s.slice(0,30);const a=fit(train),b=fit(train.map(r=>({...r,y:r.y+10})));assert.ok(Math.abs((b.predict(s[31].x)-a.predict(s[31].x))-10)<1e-7)});
test('real evaluation and forecast geometry',()=>{const a=analyze(data);assert.equal(a.training+a.testing,70);assert.equal(a.series.length,a.testing);assert.ok(Number.isFinite(a.mae));assert.ok(a.low<=a.point&&a.point<=a.high);assert.equal(a.nextDate,'2026-08-17')});
test('numeric validation and empirical quantile',()=>{assert.throws(()=>numeric('','x'));assert.throws(()=>numeric('infinity','x'));assert.equal(quantile([1,2,3,4,5],.9),5)});

test('stock band rounds up without floating-point overshoot at whole units',()=>{const a=analyze(data.slice(0,28).map(r=>({...r,units:15})));assert.equal(wholeUnitUpperBand(a.high),15);assert.equal(wholeUnitUpperBand(15+3e-15),15);assert.equal(wholeUnitUpperBand(15.04),16);assert.equal(wholeUnitUpperBand(0),0)});
