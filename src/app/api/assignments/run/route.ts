import { respond } from '../../../../server/http'
import { runAssignment } from '../../../../server/queue'

export const runtime = 'nodejs'
export function POST() {
  return respond(runAssignment)
}
