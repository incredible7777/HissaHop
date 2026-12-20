// All values here are integer paise. The saved member order breaks ties.
export function split(amount, memberIds) {
  if (!Number.isSafeInteger(amount) || amount < 1 || !memberIds.length) {
    throw new RangeError('Expected a positive integer and at least one member')
  }
  const base = Math.floor(amount / memberIds.length)
  const remainder = amount % memberIds.length
  return memberIds.map((userId, index) => ({
    userId,
    amount: base + (index < remainder ? 1 : 0),
  }))
}

export function balances(group) {
  const result = Object.fromEntries(group.memberIds.map((id) => [id, 0]))
  for (const expense of group.expenses) {
    result[expense.paidBy] += expense.amount
    for (const share of split(expense.amount, expense.participantIds ?? group.memberIds)) {
      result[share.userId] -= share.amount
    }
  }
  for (const payment of group.payments) {
    result[payment.from] += payment.amount
    result[payment.to] -= payment.amount
  }
  return result
}

export function suggestions(net) {
  // Each transfer clears at least one member's balance.
  const accounts = Object.entries(net).map(([id, amount]) => ({ id, amount }))
  const debtors = accounts.filter((a) => a.amount < 0).sort((a, b) => a.amount - b.amount)
  const creditors = accounts.filter((a) => a.amount > 0).sort((a, b) => b.amount - a.amount)
  const payments = []
  let index = 0
  for (const debtor of debtors) {
    while (debtor.amount < 0) {
      const creditor = creditors[index]
      const amount = Math.min(-debtor.amount, creditor.amount)
      payments.push({ from: debtor.id, to: creditor.id, amount })
      debtor.amount += amount
      creditor.amount -= amount
      if (!creditor.amount) index++
    }
  }
  return payments
}
