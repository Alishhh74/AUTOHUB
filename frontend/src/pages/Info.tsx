import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { useLang } from '../contexts/App'
import { Message } from '../components/Message'
import { Benefits } from './Home'
export default function Info() {
  const { t } = useLang(),
    { pathname } = useLocation()
  if (pathname === '/contact')
    return (
      <div className="narrow panel pad stack">
        <h1>{t('feedback')}</h1>
        <p>{t('demo')}</p>
        <Message kind="feedback" />
      </div>
    )
  if (pathname === '/about')
    return (
      <>
        <div className="banner pad stack">
          <h1>AutoHub</h1>
          <p>{t('heroSub')}</p>
          <Link className="btn" to="/cars">
            {t('go')}
          </Link>
        </div>
        <Benefits />
        <p className="section">{t('demo')}</p>
      </>
    )
  return (
    <motion.div className="banner center" initial={{ scale: 0.94 }} animate={{ scale: 1 }}>
      <h1>404</h1>
      <h2>{t('missing')}</h2>
      <Link className="btn" to="/">
        {t('home')}
      </Link>
    </motion.div>
  )
}
