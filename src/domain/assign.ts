import { usedPoints } from './capacity'
import type { Agent, OpsRequest, RunSummary } from './types'

type Decision = Pick<OpsRequest, 'id' | 'assignedAgentId' | 'unassignedReason'>
type Result = RunSummary & { changes: Decision[] }

const compare = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1)

// All timestamps enter storage in the same ISO UTC format.
function inQueueOrder(a: OpsRequest, b: OpsRequest) {
  return a.priority - b.priority || compare(a.createdAt, b.createdAt) || compare(a.id, b.id)
}

export function assign(agents: readonly Agent[], requests: readonly OpsRequest[]): Result {
  const used = usedPoints(requests)
  const pool = agents.map((agent) => ({
    ...agent,
    free: agent.capacity - (used.get(agent.id) ?? 0),
  }))
  const pending = requests.filter((row) => row.assignedAgentId === null).sort(inQueueOrder)
  const changes: Decision[] = []
  const unassignedIds: string[] = []
  let assignedCount = 0

  for (const request of pending) {
    const { id, skill, effortPoints } = request
    let hasSkill = false
    let winner: (typeof pool)[number] | undefined
    for (const agent of pool) {
      if (!agent.skills.includes(skill)) continue
      hasSkill = true
      if (agent.free < effortPoints) continue
      // Subtracting the same effort from each candidate preserves their ordering.
      if (!winner || agent.free > winner.free || (agent.free === winner.free && agent.id < winner.id))
        winner = agent
    }
    if (winner) {
      winner.free -= effortPoints
      changes.push({ id, assignedAgentId: winner.id, unassignedReason: null })
      assignedCount++
    } else {
      const reason = hasSkill ? 'no_capacity' : 'no_matching_skill'
      unassignedIds.push(id)
      if (request.unassignedReason !== reason) {
        changes.push({ id, assignedAgentId: null, unassignedReason: reason })
      }
    }
  }
  return { changes, assignedCount, unassignedIds }
}
