import type { DatabaseSync } from 'node:sqlite'
import seed from '../../data/seed.json'
import { skills, type Skill } from '../domain/types'
import { validateRequest } from '../domain/validation'

export function seedDatabase(db: DatabaseSync) {
  const addAgent = db.prepare('INSERT INTO agents(id,name,capacity) VALUES(?,?,?)')
  const addSkill = db.prepare('INSERT INTO agent_skills(agentId,skill) VALUES(?,?)')
  const addRequest = db.prepare(`
    INSERT INTO requests(id,title,priority,skill,effortPoints,createdAt)
    VALUES(?,?,?,?,?,?)
  `)
  for (const { id, name, capacity, skills: list } of seed.agents) {
    if (
      !id.trim() ||
      !name.trim() ||
      !Number.isSafeInteger(capacity) ||
      capacity < 0 ||
      !list.length ||
      list.some((skill) => !skills.includes(skill as Skill))
    ) {
      throw new Error('Invalid seed agent: ' + id)
    }
    addAgent.run(id, name, capacity)
    for (const skill of list) addSkill.run(id, skill)
  }
  for (const { id, createdAt, ...input } of seed.requests) {
    const parsed = validateRequest(input)
    if (!id.trim() || !parsed.ok || new Date(createdAt).toISOString() !== createdAt) {
      throw new Error('Invalid seed request: ' + id)
    }
    const { title, priority, skill, effortPoints } = parsed.data
    addRequest.run(id, title, priority, skill, effortPoints, createdAt)
  }
}
