import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, X } from 'lucide-react'
import { split } from '@hissahop/backend/money.js'
import { money, paise } from './utils'
import { Avatar } from './People'

function GroupFields({ users, me, group }) {
  const [cover, setCover] = useState(group?.cover || 'coast')
  return (
    <>
      <label className="field">
        Group name
        <input
          name="name"
          defaultValue={group?.name}
          required
          maxLength={60}
          placeholder="e.g. Pondicherry weekend"
        />
      </label>
      <fieldset>
        <legend>Cover</legend>
        <div className="covers">
          {['coast', 'city', 'hills'].map((id) => (
            <label key={id}>
              <input
                type="radio"
                aria-label={id}
                value={id}
                name="cover"
                checked={id === cover}
                onChange={() => setCover(id)}
              />
              <img src={'/' + id + '.svg'} alt="" />
              {id === cover && (
                <span>
                  <Check size={15} />
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
      {!group && (
        <fieldset>
          <legend>Members</legend>
          {users.map((u) => (
            <label className="member" key={u.id}>
              <Avatar id={u.id} size={32} />
              {u.name}
              {me === u.id && <small>You</small>}
              <input
                type="checkbox"
                name="memberIds"
                value={u.id}
                defaultChecked={me === u.id}
                disabled={me === u.id}
              />
            </label>
          ))}
        </fieldset>
      )}
    </>
  )
}

function Amount({ value, onChange }) {
  return (
    <label className="field">
      Amount (₹)
      <input
        name="amount"
        required
        inputMode="decimal"
        placeholder="0.00"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={12}
      />
    </label>
  )
}

function Expense({ group, name, me, expense }) {
  const [value, setValue] = useState(expense ? (expense.amount / 100).toFixed(2) : '')
  const amount = paise(value)
  return (
    <>
      <label className="field">
        Description
        <input
          required
          name="description"
          defaultValue={expense?.description}
          maxLength={100}
          placeholder="e.g. Dinner at the beach"
        />
      </label>
      <Amount value={value} onChange={setValue} />
      <label className="field">
        Paid by
        <select name="paidBy" defaultValue={expense?.paidBy || me}>
          {group.memberIds.map((id) => (
            <option value={id} key={id}>
              {name(id)}
            </option>
          ))}
        </select>
      </label>
      <div className="preview">
        <strong>Split equally</strong>
        {amount >= 100 && amount <= 10000000 ? (
          split(amount, group.memberIds).map((s) => (
            <div key={s.userId} className="between">
              <span>{name(s.userId)}</span>
              {money(s.amount)}
            </div>
          ))
        ) : (
          <p>Enter ₹1 to ₹1,00,000 to preview everyone’s share.</p>
        )}
      </div>
    </>
  )
}

function Payment({ group, initial, name }) {
  const [index, setIndex] = useState(initial)
  const [value, setValue] = useState((group.suggestions[initial].amount / 100).toFixed(2))
  const { from, to, amount } = group.suggestions[index]
  return (
    <>
      <p>Record a payment that already happened. No money will be transferred.</p>
      <label className="field">
        Payment
        <select
          name="payment"
          value={index}
          onChange={(e) => {
            const next = Number(e.target.value)
            setIndex(next)
            setValue((group.suggestions[next].amount / 100).toFixed(2))
          }}
        >
          {group.suggestions.map((s, i) => (
            <option key={i} value={i}>
              {name(s.from)} → {name(s.to)}
            </option>
          ))}
        </select>
      </label>
      <Amount value={value} onChange={setValue} />
      <div className="preview between">
        <Avatar id={from} />
        <ArrowRight size={18} />
        <Avatar id={to} />
        <span>Up to {money(amount)}</span>
      </div>
    </>
  )
}

export function Editor({ modal, group, name, users, me, busy, save, close }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  useEffect(() => {
    dialog.current.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])
  const { type, expense } = modal
  const deleting = type === 'deleteExpense'
  const title = {
    groups: 'Create group',
    editGroup: 'Edit group',
    expenses: 'Add expense',
    editExpense: 'Edit expense',
    deleteExpense: 'Delete expense',
    payments: 'Settle up',
  }[type]
  const action =
    type === 'payments' ? 'Record payment' : type.startsWith('edit') ? 'Save changes' : title

  async function submit(event) {
    event.preventDefault()
    setError('')
    const data = new FormData(event.currentTarget)
    const amount = paise(data.get('amount') || '')
    let body
    if (type === 'groups') {
      body = { name: data.get('name'), memberIds: data.getAll('memberIds'), cover: data.get('cover') }
      if (!body.memberIds.length) return setError('Select at least one other person.')
    } else if (type === 'editGroup') {
      body = { name: data.get('name'), cover: data.get('cover') }
    } else if (type === 'expenses' || type === 'editExpense') {
      body = { description: data.get('description'), amount, paidBy: data.get('paidBy') }
    } else if (type === 'payments') {
      const suggestion = group.suggestions[Number(data.get('payment'))]
      if (!amount || amount > suggestion.amount)
        return setError('Enter a payment within the suggested amount.')
      body = { from: suggestion.from, to: suggestion.to, amount }
    }
    try {
      await save(body)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="edit-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="between">
        <h2 id="edit-title">{title}</h2>
        <button disabled={busy} aria-label="Close" onClick={close} className="icon">
          <X size={21} />
        </button>
      </div>
      <form onSubmit={submit}>
        {(type === 'groups' || type === 'editGroup') && (
          <GroupFields users={users} me={me} group={group} />
        )}
        {(type === 'expenses' || type === 'editExpense') && (
          <Expense group={group} name={name} me={me} expense={expense} />
        )}
        {deleting && (
          <>
            <p className="deleteCopy">
              Remove <strong>{expense.description}</strong> ({money(expense.amount)}) from{' '}
              <strong>{group.name}</strong> for everyone? This can’t be undone.
            </p>
            <p>Balances will update. Any repayments already recorded will stay in the group.</p>
          </>
        )}
        {type === 'editExpense' && group.payments.length > 0 && (
          <p>Balances will update. Recorded payments will stay unchanged.</p>
        )}
        {type === 'payments' && <Payment group={group} name={name} initial={modal.index} />}
        {error && <p role="alert">{error}</p>}
        <div className={deleting ? 'confirmActions' : undefined}>
          {deleting && (
            <button type="button" className="secondary" disabled={busy} onClick={close}>
              Cancel
            </button>
          )}
          <button type="submit" className={deleting ? 'primary danger' : 'primary wide'} disabled={busy}>
            {busy ? 'Saving…' : action}
          </button>
        </div>
      </form>
    </dialog>
  )
}
