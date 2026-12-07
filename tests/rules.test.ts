import test from 'node:test';
import assert from 'node:assert/strict';
import {validDay,checkDates,overlaps,nextStatus,canManage} from '../lib/rules.ts';
test('date validation',()=>{assert.equal(validDay('2026-02-29'),false);assert.equal(validDay('2028-02-29'),true);assert.throws(()=>checkDates('2026-01-01','2026-01-05','2026-02-01'))});
test('inclusive overlap',()=>{assert.equal(overlaps('2026-01-01','2026-01-03','2026-01-03','2026-01-04'),true);assert.equal(overlaps('2026-01-01','2026-01-03','2026-01-04','2026-01-05'),false)});
test('transition security',()=>{assert.throws(()=>nextStatus('pending','approved','borrower'));assert.throws(()=>nextStatus('approved','returned','other'));assert.equal(nextStatus('pending','approved','owner'),'approved');assert.equal(nextStatus('approved','returned','owner'),'returned')});
test('admin cannot edit other listings',()=>{assert.equal(canManage('a','b',true,'edit'),false);assert.equal(canManage('a','b',true,'delete'),true);assert.equal(canManage('a','b',false,'delete'),false)});
