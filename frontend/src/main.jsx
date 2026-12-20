import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LogOut, LayoutGrid, History as Clock, Check, ChevronDown } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import './style.css'
import { api } from './utils'
import { Avatar, Logo, Login } from './People'
import { Group, Groups, History } from './Views'
import { Editor } from './Forms'

function App() {
  const [profiles, setProfiles] = useState(null)
  const [session, setSession] = useState(() => JSON.parse(sessionStorage.getItem('hissahop')))
  const [groups, setGroups] = useState([])
  const [route, setRoute] = useState(location.hash)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(null)
  const [menu, setMenu] = useState(false)
  const me = session?.userId
  const users = profiles?.users || []
  const name = (id) => (!id ? '' : id === me ? 'You' : users.find((u) => u.id === id)?.name || 'Member')
  const current = users.find((u) => u.id === me)
  const group = groups.find((g) => route === '#group/' + g.id)
  const activity = route === '#activity'

  function logout(message = '') {
    sessionStorage.removeItem('hissahop')
    setSession(null)
    setGroups([])
    setModal(null)
    setError(message)
    setMenu(false)
    location.hash = ''
  }

  async function load(credentials) {
    setBusy(true)
    setError('')
    try {
      const available = profiles || (await api('users'))
      if (!profiles) setProfiles(available)
      if (session && !available.users.some((user) => user.id === session.userId)) return logout()
      const auth = credentials ? await api('login', null, credentials) : session
      if (auth) {
        setGroups(await api('groups', auth.token))
        sessionStorage.setItem('hissahop', JSON.stringify(auth))
        setSession(auth)
      }
    } catch (e) {
      if (e.status === 401 && session) logout(e.message)
      else setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    load()
    function navigate() {
      setRoute(location.hash)
      setModal(null)
      setMenu(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])

  async function save(type, body) {
    setBusy(true)
    try {
      const base = 'groups/' + group?.id
      const expensePath = base + '/expenses/' + modal.expense?.id
      const [path, method, message] = {
        groups: ['groups', 'POST', 'Group created'],
        editGroup: [base, 'PATCH', 'Group updated'],
        deleteGroup: [base, 'DELETE', 'Group deleted'],
        expenses: [base + '/expenses', 'POST', 'Expense added'],
        editExpense: [expensePath, 'PATCH', 'Expense updated'],
        deleteExpense: [expensePath, 'DELETE', 'Expense deleted'],
        payments: [base + '/payments', 'POST', 'Payment recorded'],
      }[type]
      const updated = await api(path, session.token, body, method, group?.revision)
      setGroups((old) => {
        const others = old.filter((g) => g.id !== updated.id)
        return type === 'deleteGroup' ? others : [updated, ...others]
      })
      setModal(null)
      location.hash = type === 'deleteGroup' ? 'groups' : 'group/' + updated.id
      setNotice(message)
    } catch (e) {
      if (e.status === 401) logout(e.message)
      else throw e
    } finally {
      setBusy(false)
    }
  }

  if (!session)
    return <Login profiles={profiles} busy={busy} onLogin={load} retry={() => load()} error={error} />
  if (error || !current)
    return (
      <div className="loading">
        {error || 'Loading your groups…'}
        {error && (
          <button className="secondary" disabled={busy} onClick={() => load()}>
            Retry
          </button>
        )}
      </div>
    )
  const open = (type, options = {}) => setModal({ type, index: 0, ...options })
  return (
    <>
      <header>
        <div className="container top">
          <a href="#groups" aria-label="HissaHop home">
            <Logo />
          </a>
          <nav>
            <a href="#groups" className={!activity ? 'active' : ''}>
              <LayoutGrid size={17} />
              Groups
            </a>
            <a href="#activity" className={activity ? 'active' : ''}>
              <Clock size={18} />
              Activity
            </a>
          </nav>
          <div
            className="account"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setMenu(false)
            }}
          >
            <button aria-label="Profile menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <Avatar id={me} />
              <span>{current.name}</span>
              <ChevronDown size={16} />
            </button>
            {menu && (
              <button className="logout panel" onClick={() => logout()}>
                <LogOut size={16} />
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="container content">
        {activity ? (
          <History groups={groups} name={name} />
        ) : group ? (
          <Group key={group.id} group={group} name={name} open={open} />
        ) : (
          <Groups groups={groups} me={me} name={name} open={open} />
        )}
      </main>
      {notice && (
        <div role="status" className="toast">
          <Check size={17} />
          {notice}
        </div>
      )}
      {modal && (
        <Editor {...{ modal, group, name, users, me, busy, save }} close={() => setModal(null)} />
      )}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
