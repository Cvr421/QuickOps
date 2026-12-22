import { respond } from '../../../server/http'
import { listAgents } from '../../../server/queue'

export const runtime = 'nodejs'
export function GET() {
  return respond((db) => ({ agents: listAgents(db) }))
}
