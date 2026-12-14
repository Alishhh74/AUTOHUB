import {
  useState,
  createContext,
  useContext,
  useRef,
  useEffect,
  ReactNode,
  ComponentProps,
  useId,
} from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { X, ChevronDown, Eye, EyeOff, CarFront, ArrowRight } from 'lucide-react'
import { useLang } from '../contexts/App'
export function Pic({ src, alt, ...rest }: ComponentProps<'img'>) {
  return (
    <img
      {...rest}
      src={src || '/hero.webp'}
      alt={alt || ''}
      onError={(e) => {
        e.currentTarget.src = '/hero.webp'
      }}
    />
  )
}
export function Field({
  label,
  value,
  onValue,
  choices,
  error,
  hint,
  empty,
  ...props
}: {
  label: string
  value: string
  onValue: (v: string) => void
  choices?: string[]
  error?: boolean
  hint?: string
  empty?: string
} & ComponentProps<'input'>) {
  const { t } = useLang(),
    [visible, show] = useState(false),
    [blur, touched] = useState(false),
    id = useId()
  const invalid = error && (blur || !!value),
    attrs = {
      id,
      value,
      'aria-invalid': !!invalid,
      'aria-describedby': invalid || hint ? id + '-help' : undefined,
      onBlur: () => touched(true),
      onChange: (e: { target: { value: string } }) => onValue(e.target.value),
    }
  return (
    <div className="field">
      <label htmlFor={id}>{t(label)}</label>
      <div className="control">
        {choices ? (
          <>
            <select {...attrs} disabled={props.disabled}>
              <option value="">{t(empty || 'all')}</option>
              {choices.map((o) => (
                <option key={o} value={o}>
                  {t(o)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </>
        ) : props.type === 'textarea' ? (
          <textarea {...attrs} rows={4} />
        ) : (
          <>
            <input {...props} {...attrs} type={visible ? 'text' : props.type || 'text'} />
            {props.type === 'password' && (
              <button
                type="button"
                aria-label={t(visible ? 'hide' : 'show')}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            )}
          </>
        )}
      </div>
      {(invalid || hint) && (
        <motion.small
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={invalid ? 'error' : ''}
          id={id + '-help'}
        >
          {t(hint || 'invalid')}
        </motion.small>
      )}
    </div>
  )
}
export function Notice({
  task,
  success = 'saved',
}: {
  task: { busy: boolean; error: string; done: boolean }
  success?: string
}) {
  const { t } = useLang()
  return (
    <div aria-live="polite" className={task.error ? 'error' : 'muted'}>
      {task.busy ? t('loading') + '…' : task.error ? t(task.error) : task.done ? t(success) : null}
    </div>
  )
}
export function Skeleton() {
  const { t } = useLang()
  return <div role="status" aria-label={t('loading')} className="skeleton" />
}
export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useLang()
  return (
    <motion.div className="center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <CarFront size={46} />
      <h2>{t('empty')}</h2>
      {children ?? (
        <Link className="btn" to="/cars">
          {t('go')} <ArrowRight />
        </Link>
      )}
    </motion.div>
  )
}
export function Load<T>({
  state,
  children,
}: {
  state: { loading: boolean; error?: string; data?: T; retry: () => void }
  children: (data: T) => ReactNode
}) {
  const { t } = useLang()
  if (state.loading) return <Skeleton />
  if (state.error || !state.data)
    return (
      <div className="center" role="alert">
        {t(state.error || 'serverError')}
        <button className="btn" onClick={state.retry}>
          {t('retry')}
        </button>
      </div>
    )
  return <>{children(state.data)}</>
}
const Dialog = createContext<{ open: boolean; set: (v: boolean) => void }>(null!)
function Root({ children }: { children: ReactNode }) {
  const [open, set] = useState(false)
  return <Dialog.Provider value={{ open, set }}>{children}</Dialog.Provider>
}
function Trigger({ children, ...props }: ComponentProps<'button'>) {
  const { set } = useContext(Dialog)
  return (
    <button type="button" {...props} onClick={() => set(true)}>
      {children}
    </button>
  )
}
function Close({ children, ...props }: ComponentProps<'button'>) {
  const { set } = useContext(Dialog)
  const { t } = useLang()
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        props.onClick?.(e)
        set(false)
      }}
    >
      {children || <X aria-label={t('close')} />}
    </button>
  )
}
function Content({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const { open, set } = useContext(Dialog),
    ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useEffect(() => {
    const el = ref.current!
    if (open) {
      el.showModal()
      const before = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        el.close()
        document.body.style.overflow = before
      }
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={() => set(false)}
      aria-labelledby={id}
      onClick={(e) => {
        if (e.target === ref.current) set(false)
      }}
    >
      <div className="stack pad">
        <div className="between">
          <h2 id={id}>{title}</h2>
          <Close className="icon" />
        </div>
        {open && children}
      </div>
    </dialog>
  )
}
export const Modal = { Root, Trigger, Close, Content }
export function Confirm({ label, action }: { label: string; action: () => void }) {
  const { t } = useLang()
  return (
    <Modal.Root>
      <Modal.Trigger className="btn outline">{t(label)}</Modal.Trigger>
      <Modal.Content title={t('confirmAction')}>
        <Modal.Close onClick={action} className="btn">
          {t(label)}
        </Modal.Close>
      </Modal.Content>
    </Modal.Root>
  )
}
export function Check({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const { t } = useLang()
  return (
    <label className="row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {t(label)}
    </label>
  )
}
