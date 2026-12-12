import { useState } from 'react'
import { email, phone } from '../../../shared/model'
import { api, useTask } from '../hooks'
import { useAuth, useLang } from '../contexts/App'
import { Field, Notice } from './UI'
export function Message({
  kind,
  vehicleId,
}: {
  kind: 'test-drive' | 'newsletter' | 'feedback'
  vehicleId?: number
}) {
  const { user } = useAuth(),
    { t } = useLang(),
    task = useTask(),
    test = kind === 'test-drive',
    feedback = kind === 'feedback'
  const [contact, set] = useState((test ? user?.phone : user?.email) || ''),
    [message, write] = useState('')
  const valid = (test ? phone : email).safeParse(contact).success
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        task.run(async () => {
          await api(
            '/' + kind,
            'POST',
            test ? { vehicleId, phone: contact } : { email: contact, message },
          )
          set('')
          write('')
        })
      }}
    >
      <Field
        label={test ? 'phone' : 'email'}
        type={test ? 'tel' : 'email'}
        value={contact}
        onValue={set}
        error={!valid}
      />
      {feedback && (
        <Field
          label="message"
          type="textarea"
          value={message}
          onValue={write}
          error={message.trim().length < 5}
        />
      )}
      <button disabled={!valid || task.busy || (feedback && message.trim().length < 5)} className="btn">
        {t('send')}
      </button>
      <Notice task={task} success="sent" />
    </form>
  )
}
