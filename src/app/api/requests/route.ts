import { validateRequest } from '../../../domain/validation'
import { problem, respond } from '../../../server/http'
import { createRequest, listRequests } from '../../../server/queue'

export const runtime = 'nodejs'
export function GET() {
  return respond((db) => ({ requests: listRequests(db) }))
}

export async function POST(request: Request) {
  const mediaType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (mediaType !== 'application/json') {
    return problem(415, 'content_type', 'Send application/json.')
  }
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return problem(400, 'malformed_json', 'The request body must be valid JSON.')
  }
  const parsed = validateRequest(input)
  if (!parsed.ok) return problem(422, 'validation', 'Check the request fields.', parsed.fields)
  return respond((db) => ({ request: createRequest(db, parsed.data) }), 201)
}
