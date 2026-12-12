import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Maximize, MapPin, ChevronLeft, ChevronRight, Phone } from 'lucide-react'
import { Car, money } from '../../../shared/model'
import { useLang, useAuth } from '../contexts/App'
import { useFetch } from '../hooks'
import { Load, Pic, Modal } from '../components/UI'
import { Action, Collection } from '../components/Vehicles'
import { Message } from '../components/Message'
export const specs = [
  'year',
  'mileage',
  'engine',
  'power',
  'fuel',
  'transmission',
  'drive',
  'body',
  'condition',
  'exterior',
  'interior',
  'equipment',
] as const
function Gallery({ c }: { c: Car }) {
  const [index, set] = useState(0),
    { t } = useLang(),
    title = c.brand + ' ' + c.model,
    n = c.images.length
  const move = (delta: number) => set((i) => (i + delta + n) % n)
  const image = (
    <motion.img
      key={index}
      initial={{ opacity: 0.35 }}
      animate={{ opacity: 1 }}
      alt={title + ' ' + (index + 1)}
      src={c.images[index]?.url || '/hero.webp'}
      onError={(e) => {
        e.currentTarget.src = '/hero.webp'
      }}
    />
  )
  const nav = (
    <div className="thumbs row">
      <button aria-label={t('back')} className="icon" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      {c.images.map((pic, i) => (
        <button key={i} aria-pressed={index === i} onClick={() => set(i)}>
          <Pic src={pic.url} alt={title + ' ' + (i + 1)} />
        </button>
      ))}
      <button aria-label={t('next')} className="icon" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>
  )
  return (
    <div
      className="stack gallery"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') move(-1)
        if (e.key === 'ArrowRight') move(1)
      }}
    >
      <Modal.Root>
        <Modal.Trigger className="bigPic" aria-label={t('images')}>
          {image}
          <Maximize />
        </Modal.Trigger>
        {nav}
        <Modal.Content wide title={title}>
          <div className="bigPic">{image}</div>
          {nav}
        </Modal.Content>
      </Modal.Root>
    </div>
  )
}
function Detail({ c }: { c: Car }) {
  const { t } = useLang(),
    { user } = useAuth()
  return (
    <>
      <div className="detail">
        <Gallery c={c} />
        <div className="panel pad stack">
          <div className="between">
            <span className="row muted">
              <MapPin />
              {t(c.city)}
            </span>
            <span>{t(c.available ? 'available' : 'unavailable')}</span>
          </div>
          <h1>
            {c.brand} {c.model}
          </h1>
          <h2>{money(c.price)}</h2>
          <p>
            {c.year} · {c.mileage.toLocaleString('ru')} км · {t(c.transmission)}
          </p>
          <div className="row">
            <Action car={c} kind="favorites" />
            <Action car={c} kind="compare" />
            <Action car={c} kind="cart" />
          </div>
          {c.available && user?.id !== c.listing.ownerId && (
            <Link className="btn" to={'/checkout?car=' + c.id}>
              {t('buy')}
            </Link>
          )}
          {c.available && (
            <Modal.Root>
              <Modal.Trigger className="btn outline">{t('test')}</Modal.Trigger>
              <Modal.Content title={t('test')}>
                <Message kind="test-drive" vehicleId={c.id} />
              </Modal.Content>
            </Modal.Root>
          )}
          <hr />
          <p>
            {t('seller')} · {c.listing.owner.name}
          </p>
          <Modal.Root>
            <Modal.Trigger className="row">
              <Phone />
              {t('call')}
            </Modal.Trigger>
            <Modal.Content title={c.listing.owner.name}>
              <a className="btn" href={'tel:' + c.listing.contact}>
                {c.listing.contact}
              </a>
              {c.listing.contact.includes('000 000') && <p>{t('demo')}</p>}
            </Modal.Content>
          </Modal.Root>
        </div>
      </div>
      <div className="two section">
        <section className="panel pad stack">
          <h2>{t('specs')}</h2>
          <dl>
            {specs.map((k) => (
              <div className="between" key={k}>
                <dt>{t(k)}</dt>
                <dd>{t(String(c[k]))}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel pad stack">
          <h2>{t('description')}</h2>
          <p>{c.description}</p>
        </section>
      </div>
      <Collection title="similar" query={'body=' + encodeURIComponent(c.body)} exclude={c.id} />
    </>
  )
}
export default function Details() {
  const { id } = useParams(),
    state = useFetch<Car>('/cars/' + id)
  return <Load state={state}>{(c) => <Detail c={c} />}</Load>
}
