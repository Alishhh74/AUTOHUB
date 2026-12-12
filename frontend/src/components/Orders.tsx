import { money, transitions } from '../../../shared/model'
import { api, useTask } from '../hooks'
import { useAuth, useLang } from '../contexts/App'
import { Empty, Notice, Confirm } from './UI'
type Order = {
  id: string
  name: string
  email: string
  phone: string
  billing: string
  city: string
  method: string
  status: string
  total: number
  createdAt: string
  items: { title: string; price: number; snapshot: string }[]
}
export function Orders({
  data,
  reload,
  admin = false,
}: {
  data: Order[]
  reload: () => void
  admin?: boolean
}) {
  const { t, lang } = useLang(),
    { refresh } = useAuth(),
    task = useTask()
  function update(o: Order, status: string) {
    task.run(async () => {
      await api((admin ? '/admin' : '') + '/orders/' + o.id, 'PATCH', { status })
      reload()
      await refresh()
    })
  }
  return data.length ? (
    <div className="stack">
      <Notice task={task} />
      {data.map((o) => (
        <details className="panel pad" key={o.id}>
          <summary>
            № {o.id} · {new Date(o.createdAt).toLocaleDateString(lang)} · {money(o.total)} ·{' '}
            {t(o.status)}
          </summary>
          <div className="stack">
            <p>
              {o.name} · {o.email} · {o.phone}
            </p>
            <p>
              {t(o.city)}, {o.billing} · {t(o.method)}
            </p>
            {o.items.map((i) => (
              <div className="between" key={JSON.parse(i.snapshot).id}>
                <span>
                  {i.title} · {JSON.parse(i.snapshot).mileage} км
                </span>
                <b>{money(i.price)}</b>
              </div>
            ))}
            <div className="row wrapRow">
              {admin
                ? transitions[o.status].map((s) => (
                    <Confirm key={s} label={s} action={() => update(o, s)} />
                  ))
                : o.status === 'PENDING' && (
                    <Confirm label="cancel" action={() => update(o, 'CANCELLED')} />
                  )}
            </div>
          </div>
        </details>
      ))}
    </div>
  ) : (
    <Empty />
  )
}
