import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  ChevronRight,
  ArrowLeft,
  Plus,
  Car,
  ReceiptText,
  Utensils,
  BedDouble,
  ShoppingBasket,
  Search,
  Check,
  ArrowRight,
  Pencil,
  Trash2,
} from 'lucide-react'
import { Avatar, Stack } from './People'
import { dateLabel, signed, money, tone } from './utils'

function category(text) {
  if (/dinner|breakfast|lunch|food|tea|coffee|restaurant|pizza/i.test(text)) return [Utensils, 'peach']
  if (/cab|bus|scooter|taxi|ticket|fuel|train|flight/i.test(text)) return [Car, 'sky']
  if (/stay|hotel|room|camp|rent/i.test(text)) return [BedDouble, 'lilac']
  if (/grocer|shop|market/i.test(text)) return [ShoppingBasket, 'mint']
  return [ReceiptText, 'lilac']
}

function collect(groups) {
  return groups
    .flatMap((g) => [...g.expenses, ...g.payments].map((item) => ({ ...item, group: g })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function History({ groups, name, mode, open }) {
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const recent = mode === 'recent'
  const detail = mode === 'detail'
  const feed = collect(groups).filter((item) => {
    if (filter === 'Expenses' && !item.paidBy) return false
    if (filter === 'Payments' && item.paidBy) return false
    return [item.description, item.group.name, name(item.paidBy), name(item.from), name(item.to)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  })
  return (
    <section className="history">
      <div className="between sectionHead">
        <h2>{recent ? 'Recent activity' : detail ? 'Group activity' : 'All activity'}</h2>
        {recent ? (
          <a className="link" href="#activity">
            View all <ArrowRight size={16} />
          </a>
        ) : (
          <label className="search">
            <Search size={17} />
            <input
              aria-label="Search activity"
              placeholder="Search activity"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
      </div>
      {!recent && (
        <div className="filters">
          {['All', 'Expenses', 'Payments'].map((f) => (
            <button key={f} onClick={() => setFilter(f)} aria-pressed={f === filter}>
              {f}
            </button>
          ))}
        </div>
      )}
      <div className="panel entries">
        {!feed.length && (
          <p className="empty">
            {query || filter !== 'All'
              ? 'No matching activity.'
              : 'Expenses and payments will appear here.'}
          </p>
        )}
        {(recent ? feed.slice(0, 4) : feed).map((item) => {
          const { description, group, paidBy, amount, from, to, id, createdAt, shares } = item
          const [Icon, color] = paidBy ? category(description) : [ArrowRightLeft, 'mint']
          const row = (
            <>
              <span className={'symbol ' + color}>
                <Icon size={20} />
              </span>
              <div className="entryText">
                <strong>{description || 'Payment'}</strong>
                <span>
                  {paidBy
                    ? name(paidBy) === 'You'
                      ? 'You paid'
                      : 'Paid by ' + name(paidBy)
                    : name(from) + ' paid ' + (name(to) === 'You' ? 'you' : name(to))}
                  {!detail && ' · ' + group.name}
                  {item.editedAt && ' · Edited'}
                </span>
              </div>
              <div className="entryAmt">
                <strong>{money(amount)}</strong>
                <span title={new Date(createdAt).toLocaleString('en-IN')}>{dateLabel(createdAt)}</span>
              </div>
            </>
          )
          return detail && shares ? (
            <details key={id}>
              <summary className="entry">
                {row}
                <ChevronRight size={16} />
              </summary>
              <div className="shareList">
                {shares.map((s) => (
                  <div className="between" key={s.userId}>
                    {name(s.userId)}
                    <b>{money(s.amount)}</b>
                  </div>
                ))}
                <div className="expenseActions">
                  <button onClick={() => open('editExpense', { expense: item })}>
                    <Pencil size={15} />
                    Edit expense
                  </button>
                  <button className="remove" onClick={() => open('deleteExpense', { expense: item })}>
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </div>
            </details>
          ) : detail ? (
            <div className="entry payment" key={id}>
              {row}
            </div>
          ) : (
            <a key={id} className="entry" href={'#group/' + group.id}>
              {row}
              <ChevronRight size={16} />
            </a>
          )
        })}
      </div>
    </section>
  )
}

function Summary({ groups, me }) {
  const amounts = groups.map((g) => g.balances[me])
  const owed = amounts.reduce((v, n) => v + Math.max(n, 0), 0)
  const debt = amounts.reduce((v, n) => v - Math.min(n, 0), 0)
  return (
    <section className="summary">
      <div className="net">
        <span>Total balance</span>
        <strong>{signed(owed - debt)}</strong>
      </div>
      <div>
        <span>
          <ArrowDownLeft size={18} />
          You’re owed
        </span>
        <strong>{money(owed)}</strong>
      </div>
      <div>
        <span>
          <ArrowUpRight size={18} />
          You owe
        </span>
        <strong>{money(debt)}</strong>
      </div>
      <svg className="plane" viewBox="0 0 290 164" aria-hidden="true">
        <path
          fill="none"
          stroke="#d8d2ff"
          strokeWidth="2"
          strokeDasharray="5 6"
          d="M0 174Q93 132 113 108C161 47 52 73 96 109Q129 134 192 78"
        />
        <g transform="translate(117 28) rotate(-9)">
          <path fill="#f8f7ff" d="M0 26L144 0 88 103 66 63Z" />
          <path fill="#bdb0ff" d="M49 53L144 0 68 64 48 94Z" />
          <path fill="#9980ec" d="M48 94l20-30 15 10Z" />
          <path fill="#ede9ff" d="M68 64L144 0 88 103Z" />
        </g>
      </svg>
    </section>
  )
}

export function Groups({ groups, me, name, open }) {
  return (
    <>
      <div className="between title">
        <h1>Your groups</h1>
        <button className="primary" onClick={() => open('groups')}>
          <Plus size={20} />
          Create group
        </button>
      </div>
      <Summary groups={groups} me={me} />
      <div className="cards">
        {groups.map((g) => {
          const net = g.balances[me]
          return (
            <a className="card panel" href={'#group/' + g.id} key={g.id}>
              <img className="cover" src={'/' + g.cover + '.svg'} alt="" />
              <div className="cardBody">
                <Stack ids={g.memberIds} />
                <div className="between">
                  <h3>{g.name}</h3>
                  <ChevronRight size={19} />
                </div>
                <div className="meta">
                  {g.memberIds.length} members <i /> {g.expenses.length}{' '}
                  {g.expenses.length === 1 ? 'expense' : 'expenses'}
                </div>
                <div className={'status ' + tone(net)}>
                  {net ? (
                    <>
                      {net > 0 ? 'You’re owed ' : 'You owe '}
                      <b>{money(net)}</b>
                    </>
                  ) : (
                    <>
                      <Check size={17} />
                      All settled for you
                    </>
                  )}
                </div>
              </div>
            </a>
          )
        })}
      </div>
      {!groups.length && <p className="empty">Create your first group to start sharing expenses.</p>}
      <History groups={groups} name={name} mode="recent" />
    </>
  )
}

export function Group({ group, name, open }) {
  const total = group.expenses.reduce((v, e) => v + e.amount, 0)
  return (
    <>
      <div className="between">
        <a className="back" href="#groups">
          <ArrowLeft size={17} />
          All groups
        </a>
        <button className="editGroup" onClick={() => open('editGroup')}>
          <Pencil size={15} />
          Edit group
        </button>
      </div>
      <div className="groupHeader">
        <img src={'/' + group.cover + '.svg'} alt="" />
        <div className="grow">
          <h1>{group.name}</h1>
          <p>
            {group.memberIds.length} members · {money(total)} spent
          </p>
        </div>
        <div className="actions">
          <button
            className="secondary"
            disabled={!group.suggestions.length}
            onClick={() => open('payments')}
          >
            <ArrowRightLeft size={17} />
            Settle up
          </button>
          <button className="primary" onClick={() => open('expenses')}>
            <Plus size={20} />
            Add expense
          </button>
        </div>
      </div>
      <div className="columns">
        <aside>
          <div className="panel side">
            <h2>Balances</h2>
            {group.memberIds.map((id) => (
              <div key={id} className="member">
                <Avatar id={id} />
                {name(id)}
                <b className={tone(group.balances[id])}>{signed(group.balances[id])}</b>
              </div>
            ))}
          </div>
          <div className="panel side">
            <h2>Who pays whom</h2>
            {group.suggestions.length === 0 && <p>Everyone is settled up.</p>}
            {group.suggestions.map(({ from, to, amount }, index) => (
              <button className="transfer" key={index} onClick={() => open('payments', { index })}>
                <span>
                  <b>
                    {name(from).split(' ')[0]} <ArrowRight size={15} /> {name(to).split(' ')[0]}
                  </b>
                  {money(amount)}
                </span>
                <span className="link">
                  Settle up <ChevronRight size={15} />
                </span>
              </button>
            ))}
          </div>
        </aside>
        <History mode="detail" groups={[group]} name={name} open={open} />
      </div>
    </>
  )
}
