import { createContext, ReactNode, useState, useEffect, useCallback, useContext, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { api, useLocalStorage } from '../hooks'
import { translate } from '../locales'
import type { Car, Person, Bucket } from '../../../shared/model'
type Auth = {
  user: Person | null
  setUser: (u: Person | null) => void
  notify: (msg: string) => void
  refresh: () => Promise<void>
}
export const AuthContext = createContext<Auth>(null!)
export const ThemeContext = createContext<{ theme: string; setTheme: (s: string) => void }>(null!)
export const LanguageContext = createContext<{
  lang: string
  t: (s: string) => string
  setLang: (s: string) => void
}>(null!)
export const useAuth = () => useContext(AuthContext)
export const useTheme = () => useContext(ThemeContext)
export const useLang = () => useContext(LanguageContext)
type List = { items: Car[]; toggle: (car: Car) => Promise<void> }
export const FavoritesContext = createContext<List>(null!),
  CartContext = createContext<List>(null!),
  CompareContext = createContext<List>(null!)
export function useLists() {
  return {
    favorites: useContext(FavoritesContext),
    cart: useContext(CartContext),
    compare: useContext(CompareContext),
  }
}
const buckets: Bucket[] = ['favorites', 'cart', 'compare']
const empty: Record<Bucket, Car[]> = { favorites: [], cart: [], compare: [] }
export function Providers({ children }: { children: ReactNode }) {
  const [lang, language] = useLocalStorage('language', 'ru'),
    [theme, appearance] = useLocalStorage('theme', 'light')
  const t = translate(lang),
    [msg, notify] = useState(''),
    [user, change] = useState<Person | null>(null),
    [ready, loaded] = useState(false),
    [error, setError] = useState(false)
  const [guest, store] = useLocalStorage('guest', empty),
    [owned, setOwned] = useState(empty)
  const guestRef = useRef(guest)
  const setUser = useCallback(
    (u: Person | null) => {
      change(u)
      if (u?.preferences) {
        appearance(u.preferences.theme)
        language(u.preferences.lang)
      }
    },
    [appearance, language],
  )
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dataset.theme = theme
  }, [lang, theme])
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => notify(''), 2600)
      return () => clearTimeout(timer)
    }
  }, [msg])
  useEffect(() => {
    api('/auth/me')
      .then((r) => {
        setUser(r.user)
        loaded(true)
      })
      .catch(() => setError(true))
  }, [setUser])
  const refresh = useCallback(async () => {
    const [favorites, cart, compare] = await Promise.all(buckets.map((k) => api<Car[]>('/' + k)))
    setOwned({ favorites, cart, compare })
  }, [])
  const uid = user?.id
  useEffect(() => {
    if (!uid) {
      setOwned(empty)
      return
    }
    let alive = true
    async function merge() {
      for (const k of buckets)
        for (const c of guestRef.current[k]) {
          try {
            await api('/' + k, 'POST', { vehicleId: c.id })
          } catch (e) {
            if (!['unavailable', 'full'].includes((e as Error).message)) throw e
            notify((e as Error).message)
          }
        }
      if (alive) {
        await refresh()
        guestRef.current = empty
        store(empty)
      }
    }
    merge().catch(() => notify('serverError'))
    return () => {
      alive = false
    }
  }, [uid, refresh, store])
  const save = (l: string, h: string) => {
    language(l)
    appearance(h)
    if (user)
      api('/profile/preferences', 'PUT', { lang: l, theme: h }).catch(() => notify('serverError'))
  }
  function list(k: Bucket): List {
    const items = (user ? owned : guest)[k]
    return {
      items,
      async toggle(c) {
        const items = (user ? owned : guestRef.current)[k]
        const has = items.some((x) => x.id === c.id)
        if (!has && items.length >= (k === 'compare' ? 3 : 50)) return notify('full')
        try {
          if (user) {
            await api('/' + k + (has ? '/' + c.id : ''), has ? 'DELETE' : 'POST', { vehicleId: c.id })
            await refresh()
          } else {
            guestRef.current = {
              ...guestRef.current,
              [k]: has ? items.filter((x) => x.id !== c.id) : [...items, c],
            }
            store(guestRef.current)
          }
          notify(has ? 'removed' : 'added')
        } catch (e) {
          notify((e as Error).message)
        }
      },
    }
  }
  if (!ready)
    return (
      <div className="center" role="status">
        {error ? (
          <button onClick={() => location.reload()}>
            {t('serverError')} · {t('retry')}
          </button>
        ) : (
          t('loading') + '…'
        )}
      </div>
    )
  return (
    <LanguageContext.Provider value={{ lang, t, setLang: (l) => save(l, theme) }}>
      <ThemeContext.Provider value={{ theme, setTheme: (h) => save(lang, h) }}>
        <AuthContext.Provider value={{ user, setUser, notify, refresh }}>
          <FavoritesContext.Provider value={list('favorites')}>
            <CartContext.Provider value={list('cart')}>
              <CompareContext.Provider value={list('compare')}>
                {children}
                <AnimatePresence>
                  {msg && (
                    <motion.div
                      role="status"
                      className="toast"
                      key={msg}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      {t(msg)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </CompareContext.Provider>
            </CartContext.Provider>
          </FavoritesContext.Provider>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </LanguageContext.Provider>
  )
}
