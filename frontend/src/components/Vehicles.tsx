import { motion } from 'motion/react'
import { ArrowUpRight, MapPin, Gauge, CalendarDays } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bucket, Car, money } from '../../../shared/model'
import { useLists, useLang } from '../contexts/App'
import { icons } from '../layouts/Frame'
import { useFetch } from '../hooks'
import { Load, Pic, Empty } from './UI'
export function Action({ car, kind }: { car: Car; kind: Bucket }) {
  const { t } = useLang(),
    list = useLists()[kind],
    active = list.items.some((i) => i.id === car.id),
    Icon = icons[kind]
  return (
    <motion.button
      type="button"
      className={'icon ' + (active ? 'selected' : '')}
      whileTap={{ scale: 0.83 }}
      aria-label={t(kind)}
      aria-pressed={active}
      title={t(kind)}
      disabled={!active && !car.available}
      onClick={() => list.toggle(car)}
    >
      <motion.span key={String(active)} initial={{ scale: 0.7 }} animate={{ scale: 1 }}>
        <Icon fill={active && kind === 'favorites' ? 'currentColor' : 'none'} />
      </motion.span>
    </motion.button>
  )
}
export function VehicleCard({ car: c, index = 0 }: { car: Car; index?: number }) {
  const { t } = useLang(),
    href = '/cars/' + c.id,
    title = c.brand + ' ' + c.model
  return (
    <motion.article
      className="panel vehicle"
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '80px' }}
      transition={{ delay: (index % 4) * 0.045 }}
    >
      <div className="cover">
        <Link to={href}>
          <Pic loading="lazy" src={c.images[0]?.url} alt={title} />
        </Link>
        <Action car={c} kind="favorites" />
        {(!c.available || c.offer) && (
          <b className="tag">{t(!c.available ? 'unavailable' : 'offers')}</b>
        )}
      </div>
      <div className="vehicleText stack">
        <div>
          <h3>
            <Link to={href}>{title}</Link>
          </h3>
          <strong>{money(c.price)}</strong>
        </div>
        <div className="row muted meta">
          <CalendarDays />
          {c.year}
          <Gauge />
          {c.mileage.toLocaleString('ru')} км · {t(c.fuel)}
        </div>
        <div className="between">
          <span className="row muted">
            <MapPin size={16} />
            {t(c.city)}
          </span>
          <div className="row">
            <Action kind="compare" car={c} />
            <Action kind="cart" car={c} />
          </div>
        </div>
      </div>
    </motion.article>
  )
}
export function Grid({ items, list = false }: { items: Car[]; list?: boolean }) {
  return items.length ? (
    <div className={list ? 'listView' : 'carsGrid'}>
      {items.map((c, i) => (
        <VehicleCard key={c.id} car={c} index={i} />
      ))}
    </div>
  ) : (
    <Empty />
  )
}
export function Section({
  title,
  to,
  children,
}: {
  title: string
  to?: string
  children: React.ReactNode
}) {
  const { t } = useLang()
  return (
    <section className="section">
      <div className="between">
        <h2>{t(title)}</h2>
        {to && (
          <Link to={to} className="arrow">
            {t('seeAll')}
            <ArrowUpRight size={18} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
export function Collection({
  title,
  query,
  exclude,
}: {
  title: string
  query: string
  exclude?: number
}) {
  const state = useFetch<{ items: Car[] }>('/cars?limit=5&' + query)
  return (
    <Section title={title} to={'/cars?' + query}>
      <Load state={state}>
        {(d) => <Grid items={d.items.filter((c) => c.id !== exclude).slice(0, 4)} />}
      </Load>
    </Section>
  )
}
