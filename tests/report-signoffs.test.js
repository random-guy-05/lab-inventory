import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportChangeError } from '../src/reports/report-validation.js';
import { validReportReview } from '../src/reports/report-signoffs.js';

test('a report accepts signatures in order and keeps the saved contents immutable', () => {
  const date = '2026-12-06T12:00:00.000Z';
  const now = Date.parse(date);
  const members = ['writer', 'reviewer', 'approver'];
  const canSign = (member) => members.includes(member);
  const report = { id: 'report', author: 'writer', title: 'Inventory', review: { reviewer: 'reviewer', approver: 'approver' } };
  assert.ok(validReportReview(report));
  assert.equal(reportChangeError([], [report], 'writer', canSign, now), '');
  const sign = (before, role, member) => ({ ...before, signoffs: [...(before.signoffs ?? []), { role, member, date }] });
  const written = sign(report, 'Writer', 'writer');
  assert.match(reportChangeError([report], [written], 'reviewer', canSign, now), /assigned member/);
  assert.equal(reportChangeError([report], [written], 'writer', canSign, now), '');
  const reviewed = sign(written, 'Reviewer', 'reviewer');
  assert.equal(reportChangeError([written], [reviewed], 'reviewer', canSign, now), '');
  const signed = sign(reviewed, 'Approver', 'approver');
  assert.equal(reportChangeError([reviewed], [signed], 'approver', canSign, now), '');
  assert.match(reportChangeError([reviewed], [{ ...signed, title: 'Edited' }], 'approver', canSign, now), /cannot be edited/);
  assert.ok(!validReportReview(sign(report, 'Reviewer', 'reviewer')));
});
