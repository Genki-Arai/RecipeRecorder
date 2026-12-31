import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyUnit, formatClock, formatDuration, parseCount } from '../src/lib/format.ts';

test('formatClock', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(65_999), '1:05');
  assert.equal(formatClock(3_723_000), '1:02:03');
  assert.equal(formatClock(-500), '0:00');
});
test('formatDuration', () => {
  assert.equal(formatDuration(45_000), '45秒');
  assert.equal(formatDuration(180_000), '3分');
  assert.equal(formatDuration(200_000), '3分20秒');
  assert.equal(formatDuration(3_600_000), '1時間');
  assert.equal(formatDuration(3_900_000), '1時間5分');
});
test('applyUnit', () => {
  assert.equal(applyUnit('200', 'g'), '200g');
  assert.equal(applyUnit('2', '大さじ'), '大さじ2');
  assert.equal(applyUnit('大さじ2', '小さじ'), '小さじ2');
  assert.equal(applyUnit('1/2', '個'), '1/2個');
  assert.equal(applyUnit('½', '個'), '1/2個');
  assert.equal(applyUnit('２', '本'), '2本');
  assert.equal(applyUnit('3', '少々'), '少々');
  assert.equal(applyUnit('', '大さじ'), '大さじ');
});
test('parseCount', () => {
  assert.equal(parseCount('１０'), 10);
  assert.equal(parseCount(''), 0);
  assert.equal(parseCount('-1'), null);
  assert.equal(parseCount('abc'), null);
});
