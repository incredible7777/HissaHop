import { Check, ArrowRight, MapPin, ChevronRight, ChevronLeft } from 'lucide-react'
import { useState } from 'react'

export function Logo() {
  return (
    <span className="logo">
      <img src="/hissahop.svg" width="35" height="35" alt="" />
      HissaHop
    </span>
  )
}

// Small portrait illustrations for the three demo profiles.
export function Avatar({ id, size = 36 }) {
  const boy = id === 'kabir'
  const bun = id === 'riya'
  const skin = boy ? '#c87951' : bun ? '#a85c42' : '#f2a671'
  const hair = '#2a213b'
  return (
    <svg aria-hidden="true" className="avatar" width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" fill={boy ? '#ffdfa6' : bun ? '#b3ebdb' : '#dcd2ff'} />
      {bun && <circle cx="26" cy="10" r="9" fill={hair} />}
      <path fill={boy ? '#356978' : bun ? '#ffcd57' : '#7751ee'} d="M4 50Q6 35 24 35t20 15" />
      <path fill={skin} d="M19 28h10v8q-5 7-10 0Z" />
      <path fill={hair} d="M11 23Q8 7 23 7q17-1 14 16z" />
      <ellipse cx="24" cy="22" rx="11" ry="12" fill={skin} />
      <path
        fill={hair}
        d={
          boy
            ? 'M11 21Q5 12 12 11q1-8 10-6 7-4 11 3 10 0 4 14l-5-8q-9 6-17 3l-2 6'
            : bun
              ? 'M12 23Q8 7 24 7q16 0 12 15l-6-9q-11 7-16 6Z'
              : 'M11 22Q7 14 12 10L9 7Q16 9 21 5Q34 0 34 10Q41 11 36 23L31 13Q24 18 15 16L13 23Z'
        }
      />
      <g fill={hair}>
        <ellipse cx="19" cy="22" rx="1.15" ry="1.65" />
        <ellipse cx="29" cy="22" rx="1.15" ry="1.65" />
      </g>
      <path stroke={hair} strokeWidth="1.4" strokeLinecap="round" fill="none" d="M21 28q3 3 6-1" />
      {bun && (
        <g fill="#ffe68f">
          <circle cx="13" cy="26" r="2" />
          <circle cx="35" cy="26" r="2" />
        </g>
      )}
      {boy && (
        <g stroke={hair} strokeWidth="1.3" fill="none">
          <circle cx="18" cy="22" r="4.5" />
          <circle cx="30" cy="22" r="4.5" />
          <path d="M22 22h4" />
        </g>
      )}
    </svg>
  )
}

export function Stack({ ids }) {
  return (
    <span className="stack">
      {ids.map((id) => (
        <Avatar key={id} id={id} size={32} />
      ))}
    </span>
  )
}

const slides = [
  ['coast', 'Goa'],
  ['hills', 'Manali'],
  ['city', 'Mumbai'],
]
export function Login({ profiles, onLogin, busy, error, retry }) {
  const [selected, setSelected] = useState('')
  const [slide, setSlide] = useState(0)
  const users = profiles?.users || []
  const current = users.find((u) => u.id === selected) || users[0]
  const [cover, city] = slides[slide]
  return (
    <main className="login">
      <section className="postcard" style={{ backgroundImage: 'url(/' + cover + '.svg)' }}>
        <div className="tagline">
          Good trips,
          <br />
          even splits.
        </div>
        <div className="caption">
          <span>
            <MapPin size={17} />
            {city}, India
          </span>
          <div className="row">
            <button
              aria-label="Previous cover"
              onClick={() => setSlide((slide + slides.length - 1) % slides.length)}
            >
              <ChevronLeft />
            </button>
            <button aria-label="Next cover" onClick={() => setSlide((slide + 1) % slides.length)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      </section>
      <div className="signIn">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onLogin({ userId: current.id, password: new FormData(e.currentTarget).get('password') })
          }}
        >
          <Logo />
          <h1>Welcome back</h1>
          <p>Choose a demo profile to sign in.</p>
          <div className="profiles" role="radiogroup" aria-label="Demo profiles">
            {users.map((u) => (
              <label className="profile" key={u.id}>
                <input
                  type="radio"
                  name="profile"
                  checked={current.id === u.id}
                  onChange={() => setSelected(u.id)}
                  disabled={busy}
                />
                <Avatar id={u.id} size={43} />
                {u.name}
                <span className="radio">
                  <Check size={14} strokeWidth={3} />
                </span>
              </label>
            ))}
            {!current && !error && (
              <p>{busy ? 'Loading profiles…' : 'No profiles available. Run npm run seed first.'}</p>
            )}
          </div>
          {profiles?.passwordRequired && (
            <label className="field">
              Demo password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          {current ? (
            <button className="primary wide" disabled={busy}>
              {busy ? 'Signing in…' : 'Continue as ' + current.name.split(' ')[0]}
              <ArrowRight size={20} />
            </button>
          ) : (
            <button type="button" className="primary wide" onClick={retry} disabled={busy}>
              Retry
            </button>
          )}
        </form>
      </div>
    </main>
  )
}
