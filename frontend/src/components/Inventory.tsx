import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Car, money } from '../../../shared/model'
import { useLang } from '../contexts/App'
import { api, useTask } from '../hooks'
import { Pic, Empty, Confirm, Field, Notice, Modal } from './UI'
function Row({ c, admin, reload }: { c: Car; admin: boolean; reload: () => void }) {
  const { t } = useLang(),
    [reason, set] = useState(''),
    task = useTask(),
    status = c.listing.status
  const change = (path: string, data?: unknown) =>
    task.run(async () => {
      await api(path + '/' + c.id, data ? 'PATCH' : 'DELETE', data)
      reload()
    })
  return (
    <article className="panel pad stack">
      <div className="row wrapRow">
        <Pic width={132} src={c.images[0].url} alt={c.model} />
        <div>
          <h3>
            {c.brand} {c.model} · {c.year}
          </h3>
          <p>
            {money(c.price)} · {t(status)}
          </p>
          <p className="error">{c.listing.reason}</p>
        </div>
      </div>
      <div className="row wrapRow">
        <Modal.Root>
          <Modal.Trigger className="btn outline">{t('preview')}</Modal.Trigger>
          <Modal.Content title={c.brand + ' ' + c.model}>
            <p>{c.description}</p>
            <p>
              {c.listing.owner.name} · {c.listing.contact}
            </p>
            <p>
              {c.city} · {c.power} hp · {c.mileage} km · {c.equipment}
            </p>
            {c.images.map((i) => (
              <Pic key={i.url} src={i.url} alt={c.model} />
            ))}
          </Modal.Content>
        </Modal.Root>
        {status !== 'SOLD' && (
          <>
            <Link className="btn outline" to={'/sell/' + c.id + '/edit'}>
              {t('edit')}
            </Link>
            <Confirm label="remove" action={() => change(admin ? '/admin/cars' : '/listings')} />
          </>
        )}
        {admin && status === 'PUBLISHED' && (
          <button className="btn" onClick={() => change('/admin/cars', { available: !c.available })}>
            {t(c.available ? 'hide' : 'show')}
          </button>
        )}
      </div>
      {admin && status === 'PENDING' && (
        <div className="row wrapRow">
          <button className="btn" onClick={() => change('/admin/listings', { status: 'PUBLISHED' })}>
            {t('approve')}
          </button>
          <Field label="reason" value={reason} onValue={set} />
          <button
            className="btn outline"
            disabled={reason.trim().length < 3}
            onClick={() => change('/admin/listings', { status: 'REJECTED', reason })}
          >
            {t('reject')}
          </button>
        </div>
      )}
      <Notice task={task} />
    </article>
  )
}
export function Inventory({
  data,
  admin = false,
  reload,
}: {
  data: Car[]
  admin?: boolean
  reload: () => void
}) {
  const { t } = useLang()
  return (
    <div className="stack">
      <Link className="btn" to="/sell">
        {t('newListing')}
      </Link>
      {data.length ? data.map((c) => <Row key={c.id} c={c} reload={reload} admin={admin} />) : <Empty />}
    </div>
  )
}
