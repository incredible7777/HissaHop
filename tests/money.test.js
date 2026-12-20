import test from 'node:test'
import assert from 'node:assert/strict'
import { split, balances, suggestions } from '../shared/money.js'

const memberIds = ['a', 'b', 'c']
test('the first member receives the extra paisa on ₹100', () => {
  assert.deepEqual(
    split(10000, memberIds).map((s) => s.amount),
    [3334, 3333, 3333],
  )
})
test('shares are fair and conserve every paisa, including at the maximum', () => {
  for (const amount of [1, 100, 101, 102, 9999999, 10000000]) {
    const shares = split(amount, memberIds).map((s) => s.amount)
    assert.equal(
      shares.reduce((a, b) => a + b),
      amount,
    )
    assert.ok(Math.max(...shares) - Math.min(...shares) <= 1)
  }
  for (const invalid of [-100, 0, 1.1, NaN]) assert.throws(() => split(invalid, memberIds))
})
test('credit includes the payer’s own share and partial repayments', () => {
  const group = { memberIds, expenses: [{ amount: 10000, paidBy: 'b' }], payments: [] }
  assert.deepEqual(balances(group), { a: -3334, b: 6667, c: -3333 })
  group.payments.push({ from: 'a', to: 'b', amount: 1000 })
  assert.deepEqual(balances(group), { a: -2334, b: 5667, c: -3333 })
})
test('suggestions clear all balances across different payer combinations', () => {
  for (let i = 0; i < 100; i++) {
    const group = {
      memberIds,
      payments: [],
      expenses: [
        { amount: 101 + i * 3, paidBy: 'a' },
        { amount: 777 - i * 7, paidBy: 'b' },
      ],
    }
    const net = balances(group)
    assert.equal(net.a + net.b + net.c, 0)
    group.payments = suggestions(net)
    assert.deepEqual(balances(group), { a: 0, b: 0, c: 0 })
    assert.deepEqual(suggestions(balances(group)), [])
  }
})
