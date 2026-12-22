import type { OpsRequest } from './types'

export function usedPoints(requests: readonly OpsRequest[]) {
  const used = new Map<string, number>()
  for (const { assignedAgentId: id, effortPoints } of requests) {
    if (id !== null) used.set(id, (used.get(id) ?? 0) + effortPoints)
  }
  return used
}
