import { ReactNode, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Heart,
  ChartNoAxesColumn,
  ShoppingCart,
  UserRound,
  Menu,
  Sun,
  Moon,
  Plus,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { useAuth, useLang, useTheme, useLists } from '../contexts/App'
export const icons = { favorites: Heart, compare: ChartNoAxesColumn, cart: ShoppingCart }
export function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/mark.svg" alt="" />
      AutoHub
    </Link>
  )
}
export function Frame({ children }: { children: ReactNode }) {
  const { user } = useAuth(),
    { lang, t, setLang } = useLang(),
    { theme, setTheme } = useTheme(),
    [open, toggle] = useState(false)
  const lists = useLists(),
    { pathname } = useLocation(),
    parts = pathname.split('/').filter(Boolean)
  const nav = ['home', 'cars', 'about', 'contact', ...(user?.role === 'ADMIN' ? ['admin'] : [])]
  const links = nav.map((p) => (
    <NavLink key={p} to={p === 'home' ? '/' : '/' + p}>
      {t(p)}
    </NavLink>
  ))
  const prefs = (
    <>
      <div className="language">
        <select aria-label={t('lang')} value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="ru">RU</option>
          <option value="en">EN</option>
          <option value="kk">ҚАЗ</option>
        </select>
        <ChevronDown size={13} />
      </div>
      <button
        className="tool"
        aria-label={t('theme')}
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      >
        {theme === 'light' ? <Moon /> : <Sun />}
      </button>
    </>
  )
  const actions = (
    <>
      {(['compare', 'favorites', 'cart'] as const).map((k) => {
        const Icon = icons[k],
          n = lists[k].items.length
        return (
          <Link className={'tool ' + k} to={'/' + k} key={k} aria-label={t(k)} title={t(k)}>
            <Icon />
            {n > 0 && (
              <motion.b key={n} initial={{ scale: 0.4 }} animate={{ scale: 1 }}>
                {n}
              </motion.b>
            )}
          </Link>
        )
      })}
    </>
  )
  const account = (
    <Link
      to={user ? '/profile' : '/login'}
      aria-label={t(user ? 'profile' : 'login')}
      className="row authLink"
    >
      <UserRound />
      {t(user ? 'profile' : 'login')}
    </Link>
  )
  const sell = (
    <Link className="btn sell" to="/sell">
      <Plus />
      {t('sell')}
    </Link>
  )
  return (
    <>
      <a className="skip" href="#main">
        {t('go')}
      </a>
      <header
        onKeyDown={(e) => {
          if (e.key === 'Escape') toggle(false)
        }}
        onClick={(e) => {
          if ((e.target as Element).closest('a')) toggle(false)
        }}
      >
        <div className="wrap bar">
          <Logo />
          <nav className="desktop">{links}</nav>
          <div className="tools">
            <div className="desktop utilities">{prefs}</div>
            {actions}
            <div className="desktop loginBox">
              {account}
              {sell}
            </div>
            <button
              className="menu tool"
              aria-expanded={open}
              aria-label={t('menu')}
              onClick={() => toggle(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav
              className="mobileNav"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {links}
              {account}
              {sell}
              <div className="row">{prefs}</div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main id="main" className={pathname === '/' ? '' : 'wrap inner'}>
        {parts.length > 0 && (
          <nav className="crumb">
            <Link to="/">{t('home')}</Link>
            {parts.map((p, i) => (
              <span className="row" key={i}>
                <ChevronRight size={14} />
                {i < parts.length - 1 && isNaN(+p) ? (
                  <Link to={'/' + parts.slice(0, i + 1).join('/')}>{t(p)}</Link>
                ) : (
                  t(p)
                )}
              </span>
            ))}
          </nav>
        )}
        {children}
      </main>
      <footer>
        <div className="wrap stack">
          <div className="between">
            <Logo />
            <nav>
              {links}
              <Link to="/sell">{t('sell')}</Link>
            </nav>
          </div>
          <div className="between">
            <small>© 2026 AutoHub · IITU</small>
            <small>{t('demo')}</small>
          </div>
        </div>
      </footer>
    </>
  )
}
