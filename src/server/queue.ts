import type { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { assign } from '../domain/assign'
import type { Agent, CreateRequestInput, OpsRequest, RunSummary } from '../domain/types'
import { write } from './db'

export function listAgents(db: DatabaseSync): Agent[] {
  return db
    .prepare(
      `
    SELECT a.id, a.name, a.capacity,
           json_group_array(s.skill ORDER BY s.skill) AS skills
    FROM agents a JOIN agent_skills s ON a.id = s.agentId
    GROUP BY a.id ORDER BY a.id
  `,
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      capacity: Number(row.capacity),
      skills: JSON.parse(String(row.skills)),
    }))
}

export function listRequests(db: DatabaseSync): OpsRequest[] {
  return db
    .prepare('SELECT * FROM requests ORDER BY priority, createdAt, id')
    .all() as unknown as OpsRequest[]
}

export function createRequest(db: DatabaseSync, input: CreateRequestInput): OpsRequest {
  const id = 'R-' + randomBytes(6).toString('hex').toUpperCase()
  const createdAt = new Date().toISOString()
  const { title, priority, skill, effortPoints } = input
  db.prepare(
    `
    INSERT INTO requests(id, title, priority, skill, effortPoints, createdAt)
    VALUES (?,?,?,?,?,?)
  `,
  ).run(id, title, priority, skill, effortPoints, createdAt)
  return { ...input, id, createdAt, assignedAgentId: null, unassignedReason: null }
}

export function runAssignment(db: DatabaseSync): RunSummary {
  return write(db, () => {
    const { changes, ...summary } = assign(listAgents(db), listRequests(db))
    const update = db.prepare(`
      UPDATE requests SET assignedAgentId=?, unassignedReason=?
      WHERE id=? AND assignedAgentId IS NULL
    `)
    for (const { id, assignedAgentId, unassignedReason } of changes) {
      const result = update.run(assignedAgentId, unassignedReason, id)
      if (result.changes !== 1) throw new Error('Queue update failed')
    }
    return summary
  })
}
