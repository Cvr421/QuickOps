import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { skills, type CreateRequestInput } from '../domain/types'
import { validateRequest, type Fields } from '../domain/validation'

export const skillNames = { api: 'API', ui: 'UI', data: 'Data', security: 'Security' }
interface Props {
  saving: boolean
  close: () => void
  save: (input: CreateRequestInput) => Promise<Fields | undefined>
}

export default function RequestForm({ saving, close, save }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [errors, setErrors] = useState<Fields>({})

  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    modal.querySelector('input')?.focus()
    return () => modal.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const parsed = validateRequest({
      title: form.get('title'),
      priority: Number(form.get('priority')),
      skill: form.get('skill'),
      effortPoints: Number(form.get('effortPoints')),
    })
    if (!parsed.ok) {
      setErrors(parsed.fields)
      return
    }
    setErrors({})
    const problems = await save(parsed.data)
    if (problems) setErrors(problems)
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="form-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) close()
      }}
    >
      <form onSubmit={submit} noValidate>
        <div className="between">
          <h2 id="form-title">New request</h2>
          <button
            type="button"
            className="icon"
            disabled={saving}
            aria-label="Close form"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <label>
          Request title
          <input
            name="title"
            placeholder="e.g. Fix account settings page"
            required
            onChange={() => {
              if (errors.title) setErrors((previous) => ({ ...previous, title: undefined }))
            }}
            aria-invalid={!!errors.title}
            aria-describedby="title-help"
          />
          <small id="title-help" className={errors.title ? 'invalid' : ''} aria-live="polite">
            {errors.title || '3–120 characters'}
          </small>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue="2">
            <option value="1">P1 · High</option>
            <option value="2">P2 · Medium</option>
            <option value="3">P3 · Low</option>
          </select>
        </label>
        <div className="form-pair">
          <label>
            Skill
            <select name="skill">
              {skills.map((s) => (
                <option key={s} value={s}>
                  {skillNames[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Effort
            <select name="effortPoints">
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'point' : 'points'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div role="alert" className="invalid">
          {errors.body || errors.priority || errors.skill || errors.effortPoints}
        </div>
        <div className="actions">
          <button type="button" disabled={saving} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving}>
            <Plus />
            {saving ? 'Creating…' : 'Create request'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
