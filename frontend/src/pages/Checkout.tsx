import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { CircleCheck } from 'lucide-react'
import { Car, cities, methods, purchase, account, money } from '../../../shared/model'
import { api, useFetch, useTask } from '../hooks'
import { useAuth, useLang, useLists } from '../contexts/App'
import { Field, Check, Notice, Load, Empty } from '../components/UI'
import { Summary } from './Lists'
function Form({ cars }: { cars: Car[] }) {
  const { user, refresh } = useAuth(),
    { t } = useLang(),
    go = useNavigate(),
    task = useTask()
  const [v, set] = useState({
    name: user!.name,
    email: user!.email,
    phone: user!.phone,
    city: cars[0].city,
    billing: '',
    method: methods[0],
    terms: false,
  })
  const data = { ...v, ids: cars.map((c) => c.id), expected: cars.reduce((s, c) => s + c.price, 0) }
  return (
    <div className="two">
      <form
        className="panel pad stack"
        onSubmit={(e) => {
          e.preventDefault()
          task.run(async () => {
            const order = await api('/orders', 'POST', data)
            go('/checkout/success?id=' + order.id, { replace: true })
            await refresh()
          })
        }}
      >
        {(['name', 'email', 'phone', 'city', 'billing', 'method'] as const).map((k) => (
          <Field
            key={k}
            label={k}
            choices={k === 'city' ? cities : k === 'method' ? methods : undefined}
            value={v[k]}
            onValue={(s) => set({ ...v, [k]: s })}
            error={
              k === 'email' || k === 'phone' || k === 'name'
                ? !account.shape[k].safeParse(v[k]).success
                : !v[k].trim()
            }
          />
        ))}
        <p className="muted">{t('demo')}</p>
        <Check label="terms" checked={v.terms} onChange={(terms) => set({ ...v, terms })} />
        <button className="btn" disabled={task.busy || !purchase.safeParse(data).success}>
          {t('submit')}
        </button>
        <Notice task={task} />
      </form>
      <div>
        <Summary items={cars} />
      </div>
    </div>
  )
}
function Success() {
  const [query] = useSearchParams(),
    state = useFetch('/orders/' + query.get('id')),
    { t } = useLang()
  return (
    <Load state={state}>
      {(order) => (
        <div className="center">
          <motion.div initial={{ scale: 0.2 }} animate={{ scale: 1 }}>
            <CircleCheck size={76} className="accent" />
          </motion.div>
          <h1>{t('success')}</h1>
          <p>
            № {order.id} · {money(order.total)}
          </p>
          <p>{t('demo')}</p>
          <Link className="btn" to="/profile/orders">
            {t('orders')}
          </Link>
        </div>
      )}
    </Load>
  )
}
function Fresh({ ids }: { ids: number[] }) {
  const { t } = useLang(),
    state = useFetch<{ items: Car[] }>('/cars?limit=50&ids=' + ids.join(','))
  return (
    <Load state={state}>
      {(data) =>
        data.items.length === ids.length ? (
          <Form cars={data.items} />
        ) : (
          <div className="center">
            {t('unavailable')}
            <Link to="/cart" className="btn">
              {t('cart')}
            </Link>
          </div>
        )
      }
    </Load>
  )
}
export default function Checkout() {
  const { t } = useLang(),
    { cart } = useLists(),
    [query] = useSearchParams(),
    loc = useLocation()
  const ids = query.has('car') ? [Number(query.get('car'))] : cart.items.map((c) => c.id)
  return loc.pathname.endsWith('success') ? (
    <Success />
  ) : (
    <>
      <h1>{t('checkout')}</h1>
      {ids.length ? <Fresh key={ids.join()} ids={ids} /> : <Empty />}
    </>
  )
}
