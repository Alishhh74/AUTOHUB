import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom'
import { motion, MotionConfig } from 'motion/react'
import '@fontsource-variable/manrope'
import './style.css'
import { Providers, useAuth, useLang } from './contexts/App'
import { Frame } from './layouts/Frame'
import { Skeleton } from './components/UI'
import Home from './pages/Home'
const Catalogue = lazy(() => import('./pages/Catalogue')),
  Details = lazy(() => import('./pages/Details')),
  Account = lazy(() => import('./pages/Account')),
  Lists = lazy(() => import('./pages/Lists')),
  Checkout = lazy(() => import('./pages/Checkout')),
  Sell = lazy(() => import('./pages/Sell')),
  Admin = lazy(() => import('./pages/Admin')),
  Info = lazy(() => import('./pages/Info'))
const positions = new Map<string, number>()
function Pages() {
  const loc = useLocation(),
    nav = useNavigationType(),
    { user } = useAuth(),
    { t } = useLang()
  const path = loc.pathname.split('/')[1] || 'home'
  useEffect(() => {
    document.title = t(path) + ' · AutoHub'
  }, [path, t])
  useEffect(() => {
    const y = nav === 'POP' ? positions.get(loc.key) || 0 : 0
    const record = () => positions.set(loc.key, scrollY)
    const id = setTimeout(() => window.scrollTo(0, y), y ? 350 : 0)
    window.addEventListener('scroll', record)
    return () => {
      clearTimeout(id)
      window.removeEventListener('scroll', record)
    }
  }, [loc.key, nav])
  const guard = (element: React.ReactNode, admin = false) =>
    !user ? (
      <Navigate replace to="/login" state={{ from: loc.pathname + loc.search }} />
    ) : admin && user.role !== 'ADMIN' ? (
      <Navigate replace to="/profile" />
    ) : (
      element
    )
  return (
    <Frame>
      <motion.div
        key={loc.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.24 }}
      >
        <Suspense fallback={<Skeleton />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/cars" element={<Catalogue />} />
            <Route path="/cars/:id" element={<Details />} />
            {['favorites', 'compare', 'cart'].map((p) => (
              <Route key={p} path={p} element={<Lists />} />
            ))}
            {['register', 'login', 'profile', 'profile/orders', 'profile/listings'].map((p) => (
              <Route
                key={p}
                path={p}
                element={p.startsWith('profile') ? guard(<Account />) : <Account />}
              />
            ))}
            {['checkout', 'checkout/success'].map((p) => (
              <Route key={p} path={p} element={guard(<Checkout />)} />
            ))}
            <Route path="sell" element={guard(<Sell />)} />
            <Route path="sell/:id/edit" element={guard(<Sell />)} />
            {['admin', 'admin/orders', 'admin/users', 'admin/cars'].map((p) => (
              <Route key={p} path={p} element={guard(<Admin />, true)} />
            ))}
            {['about', 'contact', '*'].map((p) => (
              <Route key={p} path={p} element={<Info />} />
            ))}
          </Routes>
        </Suspense>
      </motion.div>
    </Frame>
  )
}
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Providers>
        <Pages />
      </Providers>
    </BrowserRouter>
  </MotionConfig>,
)
