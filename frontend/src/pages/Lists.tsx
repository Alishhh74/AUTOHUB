import { useState } from 'react'
import { motion } from 'motion/react'
import { Link, useLocation } from 'react-router-dom'
import { Car, Bucket, money } from '../../../shared/model'
import { useLang, useLists } from '../contexts/App'
import { useFetch } from '../hooks'
import { Grid } from '../components/Vehicles'
import { Check, Empty, Pic, Load, Modal } from '../components/UI'
import { specs } from './Details'
function Replace({ c }: { c: Car }) {
  const { compare } = useLists(),
    cars = useFetch<{ items: Car[] }>('/cars?limit=60')
  return (
    <Load state={cars}>
      {(data) => (
        <div className="stack">
          {data.items
            .filter((i) => !compare.items.some((a) => a.id === i.id))
            .map((i) => (
              <button
                className="row"
                key={i.id}
                onClick={async () => {
                  await compare.toggle(c)
                  await compare.toggle(i)
                }}
              >
                <Pic width={72} src={i.images[0].url} />
                {i.brand} {i.model} · {i.year} · {money(i.price)}
              </button>
            ))}
        </div>
      )}
    </Load>
  )
}
function Comparison({ items }: { items: Car[] }) {
  const [diff, set] = useState(false),
    { t } = useLang(),
    { compare } = useLists()
  return (
    <div className="stack">
      <div className="between">
        <Check checked={diff} onChange={set} label="difference" />
        <Link className="arrow" to="/cars">
          + {t('cars')} ({items.length}/3)
        </Link>
      </div>
      <div className="tableScroll" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>{t('auto')}</th>
              {items.map((c) => (
                <th key={c.id}>
                  <div className="stack">
                    <Link to={'/cars/' + c.id}>
                      <Pic width={220} src={c.images[0].url} />
                      {c.brand} {c.model}
                    </Link>
                    <div className="row wrapRow">
                      <button className="accent" onClick={() => compare.toggle(c)}>
                        {t('remove')}
                      </button>
                      <Modal.Root>
                        <Modal.Trigger>{t('replace')}</Modal.Trigger>
                        <Modal.Content title={t('replace')}>
                          <Replace c={c} />
                        </Modal.Content>
                      </Modal.Root>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(['price', ...specs] as const).map((k) => {
              const different = new Set(items.map((c) => c[k])).size > 1
              return diff && !different ? null : (
                <motion.tr
                  key={k}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={different ? 'different' : ''}
                >
                  <th>{t(k)}</th>
                  {items.map((c) => (
                    <td key={c.id}>{k === 'price' ? money(c.price) : t(String(c[k]))}</td>
                  ))}
                </motion.tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
export function Summary({ items }: { items: Car[] }) {
  const { t } = useLang()
  return (
    <div className="panel pad stack">
      {items.map((c) => (
        <div key={c.id} className="between">
          <span>
            {c.brand} {c.model} · {c.year}
          </span>
          <b>{money(c.price)}</b>
        </div>
      ))}
      <hr />
      <div className="between">
        <h3>{t('total')}</h3>
        <h3>{money(items.reduce((s, c) => s + c.price, 0))}</h3>
      </div>
    </div>
  )
}
export default function Lists() {
  const { t } = useLang(),
    kind = useLocation().pathname.slice(1) as Bucket,
    { items } = useLists()[kind]
  return (
    <div className="stack">
      <h1>
        {t(kind)} · {items.length}
      </h1>
      {!items.length ? (
        <Empty />
      ) : kind === 'compare' ? (
        <Comparison items={items} />
      ) : (
        <>
          <Grid items={items} />
          {kind === 'cart' && (
            <>
              <Summary items={items} />
              {items.every((c) => c.available) ? (
                <Link className="btn" to="/checkout">
                  {t('checkout')}
                </Link>
              ) : (
                <p className="error">{t('unavailable')}</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
