import type { Fields } from '../domain/validation'
import { withDatabase } from './db'
import type { DatabaseSync } from 'node:sqlite'

export function problem(status: number, code: string, message: string, fields?: Fields) {
  return Response.json({ error: { code, message, fields } }, { status })
}

export function respond(run: (db: DatabaseSync) => unknown, status = 200) {
  try {
    return Response.json(withDatabase(run), { status, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if ((error as { errcode?: number }).errcode === 5) {
      return problem(503, 'busy', 'The queue is busy. Please try again.')
    }
    console.error('Queue operation failed', error)
    return problem(500, 'storage_error', 'Could not access the queue. Please try again.')
  }
}
