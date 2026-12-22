import { skills, type Skill, type CreateRequestInput } from './types'

export type Fields = Partial<Record<keyof CreateRequestInput | 'body', string>>
export type Validation = { ok: true; data: CreateRequestInput } | { ok: false; fields: Fields }

export function validateRequest(input: unknown): Validation {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, fields: { body: 'Expected a JSON object.' } }
  }
  const fields: Fields = {}
  const allowed = ['title', 'priority', 'skill', 'effortPoints']
  if (Object.keys(input).some((key) => !allowed.includes(key))) {
    fields.body = 'Only title, priority, skill and effortPoints are allowed.'
  }
  const { title, priority, skill, effortPoints } = input as Record<string, unknown>
  const trimmed = typeof title === 'string' ? title.trim() : ''
  const length = Array.from(trimmed).length
  if (length < 3 || length > 120) {
    fields.title = 'Enter a title of 3 to 120 characters.'
  } else if (trimmed.includes('\0')) {
    fields.title = 'Remove invalid characters from the title.'
  }
  if (priority !== 1 && priority !== 2 && priority !== 3) {
    fields.priority = 'Select a priority from 1 to 3.'
  }
  if (!skills.includes(skill as Skill)) fields.skill = 'Choose API, UI, Data or Security.'
  if (
    typeof effortPoints !== 'number' ||
    !Number.isInteger(effortPoints) ||
    effortPoints < 1 ||
    effortPoints > 5
  ) {
    fields.effortPoints = 'Choose a whole number from 1 to 5.'
  }
  if (Object.keys(fields).length) return { ok: false, fields }
  return { ok: true, data: { title: trimmed, priority, skill, effortPoints } as CreateRequestInput }
}
