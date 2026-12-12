import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { account, registration, password, email } from '../../../shared/model'
import { useAuth, useLang, useTheme } from '../contexts/App'
import { api, useTask, useFetch } from '../hooks'
import { Field, Check, Notice, Load } from '../components/UI'
import { Orders } from '../components/Orders'
import { Inventory } from '../components/Inventory'
function Identity({ mode }: { mode: 'register' | 'login' | 'profile' | 'change' }) {
  const { user, setUser, notify } = useAuth(),
    { t } = useLang(),
    loc = useLocation(),
    go = useNavigate(),
    task = useTask()
  const profile = mode === 'profile',
    change = mode === 'change',
    login = mode === 'login',
    register = mode === 'register'
  const [v, set] = useState({
    email: profile ? user!.email : '',
    phone: profile ? user!.phone : '',
    name: profile ? user!.name : '',
    password: '',
    confirm: '',
    current: '',
    terms: false,
    remember: false,
  })
  const keys = profile
    ? ['name', 'email', 'phone']
    : login
      ? ['email', 'password']
      : change
        ? ['current', 'password', 'confirm']
        : ['name', 'email', 'phone', 'password', 'confirm']
  const valid: Record<string, boolean> = {
    name: account.shape.name.safeParse(v.name).success,
    email: email.safeParse(v.email).success,
    phone: account.shape.phone.safeParse(v.phone).success,
    current: !!v.current,
    password: login ? !!v.password : password.safeParse(v.password).success,
    confirm: v.confirm === v.password && !!v.confirm,
  }
  const pass = keys.every((k) => valid[k]) && (!register || registration.safeParse(v).success)
  const strength = [
    v.password.length >= 8,
    v.password.length >= 12,
    /\d/.test(v.password),
    /[^a-zA-Z0-9]/.test(v.password),
  ].filter(Boolean).length
  async function submit() {
    if (!pass) return
    if (change) {
      await api('/profile/password', 'PUT', { current: v.current, password: v.password })
      set({ ...v, password: '', current: '', confirm: '' })
      return
    }
    const person = profile
      ? await api('/profile', 'PATCH', account.parse(v))
      : await api(
          '/auth/' + mode,
          'POST',
          login ? { email: v.email, password: v.password, remember: v.remember } : registration.parse(v),
        )
    setUser(person)
    notify('saved')
    if (!profile) go(loc.state?.from || '/profile', { replace: true })
  }
  return (
    <form
      className="panel pad stack"
      onSubmit={(e) => {
        e.preventDefault()
        task.run(submit)
      }}
      noValidate
    >
      <h2>{t(mode)}</h2>
      {keys.map((k) => (
        <Field
          key={k}
          label={k}
          type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : k === 'name' ? 'text' : 'password'}
          value={String(v[k as keyof typeof v])}
          onValue={(s) => set({ ...v, [k]: s })}
          error={!valid[k]}
          autoComplete={
            k === 'phone'
              ? 'tel'
              : k === 'name' || k === 'email'
                ? k
                : login || k === 'current'
                  ? 'current-password'
                  : 'new-password'
          }
          hint={k === 'password' && !login ? 'strength' : k === 'phone' ? '+7 7XX XXX XX XX' : undefined}
        />
      ))}
      {(register || change) && <meter min={0} max={4} value={strength} aria-label={t('strength')} />}
      {register && (
        <>
          <p className="muted">{t('demo')}</p>
          <Check label="terms" checked={v.terms} onChange={(terms) => set({ ...v, terms })} />
        </>
      )}
      {login && (
        <Check label="remember" checked={v.remember} onChange={(remember) => set({ ...v, remember })} />
      )}
      <button className="btn" disabled={!pass || task.busy}>
        {t(profile ? 'save' : mode)}
      </button>
      <Notice task={task} />
      {(login || register) && (
        <Link className="arrow" to={login ? '/register' : '/login'} state={loc.state}>
          {t(login ? 'register' : 'login')} →
        </Link>
      )}
    </form>
  )
}
function History({ listings }: { listings: boolean }) {
  const state = useFetch(listings ? '/listings' : '/orders')
  return (
    <Load state={state}>
      {(data) =>
        listings ? (
          <Inventory data={data} reload={state.retry} />
        ) : (
          <Orders data={data} reload={state.retry} />
        )
      }
    </Load>
  )
}
export default function Account() {
  const loc = useLocation(),
    { t, lang, setLang } = useLang(),
    { theme, setTheme } = useTheme(),
    { user } = useAuth(),
    task = useTask()
  const page = loc.pathname.split('/').pop()!
  if (page === 'login' || page === 'register')
    return (
      <div className="narrow">
        <Identity mode={page} />
      </div>
    )
  return (
    <div className="stack">
      <div className="between">
        <h1>{t('profile')}</h1>
        <button
          className="btn outline"
          onClick={() =>
            task.run(async () => {
              await api('/auth/logout', 'POST')
              window.location.replace('/')
            })
          }
        >
          {t('logout')}
        </button>
      </div>
      <Notice task={task} />
      <nav className="tabs">
        {[
          'profile',
          'profile/orders',
          'profile/listings',
          'favorites',
          'compare',
          'sell',
          ...(user?.role === 'ADMIN' ? ['admin'] : []),
        ].map((p) => (
          <NavLink end key={p} to={'/' + p}>
            {t(p.split('/').pop()!)}
          </NavLink>
        ))}
      </nav>
      {page === 'profile' ? (
        <div className="two">
          <Identity mode="profile" />
          <div className="stack">
            <Identity mode="change" />
            <div className="panel pad two">
              <Field
                label="theme"
                value={theme}
                choices={['dark', 'light']}
                onValue={(s) => s && setTheme(s)}
              />
              <Field
                label="lang"
                value={lang}
                choices={['ru', 'en', 'kk']}
                onValue={(s) => s && setLang(s)}
              />
            </div>
          </div>
        </div>
      ) : (
        <History listings={page === 'listings'} />
      )}
    </div>
  )
}
