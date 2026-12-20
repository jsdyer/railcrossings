import test from 'node:test';
import assert from 'node:assert/strict';
import { matches, normalise } from '../web/model.mjs';
test('matches all terms regardless of case and accent', () => {
  const row = { t: 'Montréal Public Art', s: 'Patrick Coutu', a: 'Montréal', k: 'Source', d: [] };
  assert.equal(matches(row, 'montreal coutu'), true);
  assert.equal(matches(row, 'montreal toronto'), false);
  assert.equal(matches(row, ''), true);
});
test('treats markup as plain searchable text', () => {
  assert.equal(matches({ t: '<img>', d: [] }, '<img>'), true);
  assert.equal(normalise('Québec'), 'quebec');
});
import { accessOf, groupsInView } from '../web/model.mjs';
test('viewport grouping retains coincident records and omits missing or distant positions', () => {
  const rows = [[1, 2], [1, 2], [2, 3], [80, 3], [1000, 3], null].map(point => ({point}));
  const groups = groupsInView(rows, ([x,y]) => ({x,y}), {contains: ([x]) => x < 100});
  assert.deepEqual(groups, [rows.slice(0,3), [rows[3]]]);
});
test('missing access stays unreported', () => {
  assert.equal(accessOf({d:[]}), 'Unreported');
  assert.equal(accessOf({d:[['Access','Private']]}), 'Private');
});

import { dailyTraffic, trafficScale, orderByTraffic } from '../web/model.mjs';

test('traffic estimates retain zeroes and fractions and distinguish missing readings', () => {
  const values = dailyTraffic({d: [['Reported trains per day', '0.05'], ['Reported vehicles per day', '0']]});
  assert.deepEqual(values, {trains: 0.05, vehicles: 0});
  for (const v of ['', ' ', '-', '-1', 'NaN', 'Infinity']) {
    assert.deepEqual(dailyTraffic({d: [['Reported trains per day', v]]}), {trains:null,vehicles:null});
  }
});

test('each traffic scale includes unmapped records, and ordering leaves the inventory unchanged', () => {
  const a = {traffic:{trains:null, vehicles:125}},
        b = {traffic:{trains:0, vehicles:null}},
        c = {traffic:{trains:3.5, vehicles:125}};
  const rows = [a,b,c];
  assert.deepEqual(trafficScale(rows), {trains:3.5,vehicles:125});
  assert.deepEqual(trafficScale([a]), {trains:null,vehicles:125});
  assert.deepEqual(trafficScale([b]), {trains:0,vehicles:null});
  assert.deepEqual(orderByTraffic(rows,'trains'), [c,b,a]);
  assert.deepEqual(orderByTraffic(rows,'vehicles'), [a,c,b]);
  assert.deepEqual(orderByTraffic(rows,''), [a,b,c]);
});
