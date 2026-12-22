export const skills = ['api', 'ui', 'data', 'security'] as const
export type Skill = (typeof skills)[number]
export type Priority = 1 | 2 | 3
export type Reason = 'no_capacity' | 'no_matching_skill'

export interface Agent {
  id: string
  name: string
  skills: Skill[]
  capacity: number
}

export interface CreateRequestInput {
  title: string
  priority: Priority
  skill: Skill
  effortPoints: number
}

export interface OpsRequest extends CreateRequestInput {
  id: string
  createdAt: string
  assignedAgentId: string | null
  unassignedReason: Reason | null
}

export interface RunSummary {
  assignedCount: number
  unassignedIds: string[]
}
