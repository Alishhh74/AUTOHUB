import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { useReducedMotion } from 'motion/react'
import { Person, money, transitions } from '../../../shared/model'
import { useAuth, useLang } from '../contexts/App'
import { useDebounce, useFetch, api, useTask } from '../hooks'
import { Load, Field, Confirm, Empty, Notice } from '../components/UI'
import { Orders } from '../components/Orders'
import { Inventory } from '../components/Inventory'
import { toQuery } from '../components/Search'
function Users({ data, reload }: { data: Person[]; reload: () => void }) {
  const { user } = useAuth(),
    { t } = useLang(),
    task = useTask()
  function update(u: Person, patch: Partial<Person>) {
    task.run(async () => {
      await api('/admin/users/' + u.id, 'PATCH', patch)
      reload()
    })
  }
  return (
    <div className="stack">
      <Notice task={task} />
      {!data.length && <Empty />}
      {data.map((u) => {
        const role = u.role === 'ADMIN' ? 'USER' : 'ADMIN'
        return (
          <div className="between panel pad" key={u.id}>
            <span>
              {u.name} · {u.email} · {u.role}
            </span>
            {user?.id !== u.id && (
              <div className="row wrapRow">
                <Confirm
                  label={u.active ? 'block' : 'enable'}
                  action={() => update(u, { active: !u.active })}
                />
                <Confirm label={'→ ' + role} action={() => update(u, { role })} />
              </div>
            )}
          </div>
        )
      })}
      <p>{t('demo')}</p>
    </div>
  )
}
function Stats() {
  const state = useFetch('/admin/statistics'),
    { t } = useLang(),
    reduce = useReducedMotion()
  return (
    <Load state={state}>
      {(data) => (
        <div className="stack">
          <div className="carsGrid">
            {Object.entries(data.metrics as Record<string, number>).map(([k, v]) => (
              <div key={k} className="panel pad">
                <small>{t(k)}</small>
                <h3>{k === 'revenue' ? money(v) : v}</h3>
              </div>
            ))}
          </div>
          <div className="panel pad">
            <h2>{t('cars')}</h2>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.chart}>
                <XAxis dataKey="brand" fontSize={11} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar
                  dataKey="_count"
                  name={t('cars')}
                  fill="var(--accent)"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={!reduce}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {['recent', 'feedback', 'requests'].map((k) => (
            <div className="panel pad stack" key={k}>
              <h3>{t(k)}</h3>
              {!data[k].length && <p>{t('empty')}</p>}
              {data[k].map((r: Record<string, string>) => (
                <p key={r.id}>
                  {k === 'recent'
                    ? r.id + ' · ' + t(r.status)
                    : k === 'feedback'
                      ? r.email + ' · ' + r.message
                      : '#' + r.vehicleId + ' · ' + r.phone}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
    </Load>
  )
}
function Manage({ page }: { page: string }) {
  const [q, set] = useState(''),
    [status, filter] = useState(''),
    state = useFetch('/admin/' + page + '?' + toQuery({ q: useDebounce(q), status })),
    { t } = useLang()
  return (
    <div className="stack">
      <div className="two">
        <Field type="search" label={page} value={q} onValue={set} placeholder={t('search')} />
        {page !== 'users' && (
          <Field
            label="status"
            choices={
              page === 'cars'
                ? ['DRAFT', 'PENDING', 'REJECTED', 'PUBLISHED', 'SOLD']
                : Object.keys(transitions)
            }
            value={status}
            onValue={filter}
          />
        )}
      </div>
      <Load state={state}>
        {(data) =>
          page === 'orders' ? (
            <Orders admin data={data} reload={state.retry} />
          ) : page === 'cars' ? (
            <Inventory admin data={data} reload={state.retry} />
          ) : (
            <Users data={data} reload={state.retry} />
          )
        }
      </Load>
    </div>
  )
}
export default function Admin() {
  const page = useLocation().pathname.split('/').pop()!,
    { t } = useLang()
  return (
    <div className="stack">
      <h1>{t('admin')}</h1>
      <nav className="tabs">
        {['admin', 'cars', 'orders', 'users'].map((p) => (
          <NavLink end key={p} to={p === 'admin' ? '/admin' : '/admin/' + p}>
            {t(p)}
          </NavLink>
        ))}
      </nav>
      {page === 'admin' ? <Stats /> : <Manage page={page} />}
    </div>
  )
}
