const assert = require('node:assert/strict');
const { monthlyRepeats, monthlyTrend, weeklyRotation } = require('../../src/lib/home-tools.ts');
const { markChange, applyShoppingChanges } = require('../../src/lib/shopping-queue.ts');
const { computeEqualSplit, computeSharesSplit } = require('../../src/lib/expense-split.ts');

const { formatMoney } = require('../../src/lib/currency.ts');
assert.equal(formatMoney(3213.33, 'TRY', 'en'), '3,213.33\u00a0₺');
assert.equal(formatMoney(9240, 'EUR', 'tr'), '9.240,00\u00a0€');

const jan = new Date(2027, 0, 3);
const rent = {
  title: 'Kira',
  category_id: null,
  currency_code: 'TRY',
  created_at: new Date(2026, 11, 4).toISOString(),
  total_amount: 100.51,
  expense_splits: [{ member_id: 'a' }],
  expense_payments: [{ member_id: 'a' }],
};
const current = { ...rent, created_at: jan.toISOString() };
const members = [{ id: 'a' }];
assert.deepEqual(monthlyRepeats([rent, rent], members, jan), [rent]);
assert.deepEqual(monthlyRepeats([rent, current], members, jan), []);
assert.deepEqual(monthlyRepeats([rent], [{ id: 'a', account_deleted_at: 'archived' }], jan), []);
assert.deepEqual(
  monthlyTrend([rent, current, { ...rent, currency_code: 'USD' }], 'TRY', jan).map((x) => x.cents),
  [0, 0, 0, 0, 10051, 10051],
);
assert.deepEqual(
  weeklyRotation('2026-12-25', ['b', 'a', 'c'], 4).map((x) => [x.dueDate, ...x.assigneeIds]),
  [
    ['2026-12-25', 'b'],
    ['2027-01-01', 'a'],
    ['2027-01-08', 'c'],
    ['2027-01-15', 'b'],
  ],
);
assert.deepEqual(weeklyRotation('2026-12-25', ['a'], 4), []);
const item = { id: 'x', is_purchased: false, purchased_at: null, purchased_by: null };
const add = { kind: 'add', rows: [item] };
const mark = markChange(item, 'a', jan.toISOString());
const undo = markChange(mark.after, 'a', jan.toISOString());
assert.deepEqual(applyShoppingChanges([item], [add, mark]), [mark.after]);
assert.deepEqual(applyShoppingChanges([], [add, mark, undo]), [item]);
assert.deepEqual(applyShoppingChanges([], [mark]), []);
assert.equal(applyShoppingChanges([{ ...item, name: 'new' }], [mark])[0].name, 'new');
assert.deepEqual(
  computeEqualSplit(10, ['a', 'b', 'c'], 'b').map((x) => x.amountOwed),
  [3.33, 3.34, 3.33],
);
assert.deepEqual(
  computeSharesSplit(
    10,
    new Map([
      ['a', 1],
      ['b', 2],
    ]),
    'b',
  ).map((x) => x.amountOwed),
  [3.33, 6.67],
);
const tr = require('../../src/locales/tr.json'),
  en = require('../../src/locales/en.json');
assert.deepEqual(Object.keys(tr.ui).sort(), Object.keys(en.ui).sort());
console.log(
  'PASS: repeat expenses, monthly trends, weekly rotation, offline shopping, splits, translations',
);
