import test from 'node:test';
import assert from 'node:assert/strict';
import { findQuote, buildLedger, mergeReply, buildOutputs, priorityQuestions } from '../lib/core.js';
import { extract } from '../lib/gemini.js';

const item = (o) => ({ id: '', relation: 'new', topic: 'other', point: 'P', value: 'v', status: 'Confirmed', quotes: [], question: '', deliverable: '', ...o });
const only = (raw, text) => buildLedger({ items: [item(raw)] }, text)[0];

test('quotes must exist as whole words', () => {
  assert.equal(findQuote('Medical  Shop', 'my medical shop'), 'medical shop');
  assert.equal(findQuote('pay', 'payment page'), null);
  assert.equal(findQuote('blog', 'a website'), null);
});
test('invented quote cannot be Confirmed', () => assert.equal(only({ quotes: ['a blog'] }, 'a website').status, 'Missing'));
test('hedged and negated wording stays Unclear', () => {
  assert.equal(only({ quotes: ['online payment'] }, 'Maybe online payment.').status, 'Unclear');
  assert.equal(only({ quotes: ['blog'] }, 'We do not want a blog.').status, 'Unclear');
});
test('a hedge in another sentence does not spread', () => assert.equal(only({ quotes: ['delivery'] }, 'We need delivery. Maybe a blog.').status, 'Confirmed'));
test('invented numbers are rejected', () => assert.equal(only({ value: 'Budget $100', quotes: ['budget'], deliverable: '5 pages' }, 'our budget').status, 'Unclear'));
test('dependency rule adds a blocking question, unless negated', () => {
  assert.ok(buildLedger({ items: [] }, 'site for my medical shop').some((i) => i.topic === 'prescription' && i.blocks));
  assert.ok(!buildLedger({ items: [] }, 'No delivery').some((i) => i.topic === 'delivery_area'));
  assert.equal(priorityQuestions(buildLedger({ items: [] }, 'medical shop'))[0].topic, 'prescription');
});
test('contradiction keeps both quotes and blocks the checklist', () => {
  const ledger = buildLedger({ items: [item({ value: 'Delivery and pickup', deliverable: 'Offer delivery and pickup', quotes: ['both delivery and pickup'] })] }, 'both delivery and pickup');
  const { ledger: next, changes } = mergeReply(ledger, { items: [item({ id: 'R01', relation: 'contradicts', value: 'Pickup only', quotes: ['Pickup only'] })] }, 'Pickup only', 1, 'both delivery and pickup\nPickup only');
  assert.equal(next[0].status, 'Unclear');
  assert.equal(next[0].quotes.length, 2);
  assert.equal(next[0].conflict.length, 2);
  assert.equal(changes[0].after, 'Unclear');
  assert.ok(!buildOutputs(next, 't').checklist.includes('Offer delivery'));
});
test('reply items without evidence are ignored', () => {
  const ledger = buildLedger({ items: [] }, 'a website');
  assert.equal(mergeReply(ledger, { items: [item({ id: 'R01', quotes: ['nothing'] })] }, 'ok', 1, 'ok').changes.length, 0);
});
test('API retries once on bad output, then fails', async () => {
  let calls = 0;
  const fetchImpl = async () => (calls++, { ok: true, status: 200, json: async () => ({}) });
  await assert.rejects(extract({ request: 'x' }, { key: 'k', fetchImpl }), { status: 502 });
  assert.equal(calls, 2);
  await assert.rejects(extract({ request: 'x'.repeat(8001) }, { key: 'k' }), { status: 413 });
});
