import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { Car, options, vehicle, money } from '../../../shared/model'
import { useAuth, useLang } from '../contexts/App'
import { api, useFetch, useTask } from '../hooks'
import { Field, Notice, Load, Pic } from '../components/UI'
const steps = [
  ['brand', 'model', 'year', 'price', 'mileage', 'city', 'condition'],
  ['engine', 'power', 'fuel', 'body', 'transmission', 'drive', 'exterior', 'interior'],
  ['description', 'equipment', 'contact', 'images'],
  [],
]
const numeric = ['year', 'mileage', 'price', 'engine', 'power']
function Editor({ car }: { car?: Car }) {
  const { t } = useLang(),
    { user, notify } = useAuth(),
    go = useNavigate(),
    task = useTask(),
    upload = useTask(),
    [step, move] = useState(0)
  const [v, set] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      steps
        .flat()
        .map((k) => [
          k,
          k === 'contact' ? car?.listing.contact || user!.phone : String(car?.[k as keyof Car] ?? ''),
        ]),
    ),
  )
  const [images, photos] = useState<string[]>(car?.images.map((i) => i.url) || [])
  const values = { ...v, images }
  function valid(k: string) {
    return (
      (k === 'images' || !!v[k].trim()) &&
      vehicle.shape[k as keyof typeof vehicle.shape].safeParse(k === 'images' ? images : v[k]).success
    )
  }
  const allowed = steps[step].every(valid) && !upload.busy && !task.busy
  function save(draft: boolean) {
    task.run(async () => {
      const result = await api('/listings' + (car ? '/' + car.id : ''), car ? 'PUT' : 'POST', {
        ...vehicle.parse(values),
        status: draft ? 'DRAFT' : 'PENDING',
      })
      notify(result.listing.status)
      go(user?.role === 'ADMIN' ? '/admin/cars' : '/profile/listings')
    })
  }
  async function send(files: File[]) {
    if (
      !files.length ||
      files.length + images.length > 8 ||
      files.some((f) => f.size > 5242880 || !['image/jpeg', 'image/webp', 'image/png'].includes(f.type))
    )
      throw Error('imageError')
    const body = new FormData()
    files.forEach((f) => body.append('images', f))
    photos([...images, ...(await api<string[]>('/uploads', 'POST', body))])
  }
  return (
    <div className="narrow stack">
      <h1>{t(car ? 'edit' : 'newListing')}</h1>
      <div className="between">
        {['auto', 'specs', 'images', 'preview'].map((s, i) => (
          <span key={s} className={i === step ? 'accent' : 'muted'}>
            {i + 1} · {t(s)}
          </span>
        ))}
      </div>
      <div className="progress">
        <motion.div animate={{ scaleX: (step + 1) / 4 }} />
      </div>
      <form
        className="panel pad stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (allowed) {
            if (step < 3) move(step + 1)
            else save(false)
          }
        }}
      >
        <motion.div
          key={step}
          initial={{ x: 12, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="stack"
        >
          {steps[step]
            .filter((k) => k !== 'images')
            .map((k) => (
              <Field
                key={k}
                label={k === 'contact' ? 'phone' : k}
                type={numeric.includes(k) ? 'number' : k === 'description' ? 'textarea' : 'text'}
                step={k === 'engine' ? '0.1' : undefined}
                choices={options[k]}
                value={v[k]}
                error={!valid(k)}
                onValue={(s) => set({ ...v, [k]: s })}
                hint={k === 'description' ? '10–4000' : undefined}
              />
            ))}
          {step === 2 && (
            <>
              <label className="stack">
                {t('images')} · 1–8 · JPG / PNG / WebP · ≤ 5 MB
                <input
                  className="upload"
                  type="file"
                  multiple
                  disabled={upload.busy}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    e.target.value = ''
                    upload.run(() => send(files))
                  }}
                />
              </label>
              <Notice task={upload} />
              <div className="three">
                {images.map((url, i) => (
                  <div key={url}>
                    <Pic src={url} alt={String(i + 1)} />
                    <button
                      type="button"
                      className="accent"
                      onClick={() => photos(images.filter((x) => x !== url))}
                    >
                      {t('remove')}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h2>
                {v.brand} {v.model}
              </h2>
              <h3>{money(+v.price)}</h3>
              <div className="two">
                {images.map((url) => (
                  <Pic key={url} src={url} alt={v.model} />
                ))}
              </div>
              <dl>
                {steps
                  .flat()
                  .filter((k) => k !== 'images')
                  .map((k) => (
                    <div className="between" key={k}>
                      <dt>{t(k === 'contact' ? 'phone' : k)}</dt>
                      <dd>{t(v[k])}</dd>
                    </div>
                  ))}
              </dl>
              <button
                type="button"
                className="btn outline"
                disabled={!allowed}
                onClick={() => save(true)}
              >
                {t('draft')}
              </button>
            </>
          )}
        </motion.div>
        <Notice task={task} />
        <div className="between">
          {step > 0 && (
            <button
              className="btn outline"
              type="button"
              disabled={task.busy}
              onClick={() => move(step - 1)}
            >
              {t('back')}
            </button>
          )}
          <button className="btn" disabled={!allowed}>
            {t(step === 3 ? (user?.role === 'ADMIN' ? 'save' : 'publish') : 'next')}
          </button>
        </div>
      </form>
    </div>
  )
}
function Edit({ id }: { id: string }) {
  const state = useFetch<Car>('/listings/' + id)
  return <Load state={state}>{(c) => <Editor car={c} />}</Load>
}
export default function Sell() {
  const { id } = useParams()
  return id ? <Edit id={id} /> : <Editor />
}
