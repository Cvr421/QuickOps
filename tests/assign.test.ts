import { expect, it } from 'vitest'
import { assign } from '../src/domain/assign'
import type { Agent, OpsRequest } from '../src/domain/types'

const agent = (id: string, capacity = 2): Agent => ({ id, name: id, capacity, skills: ['api', 'ui'] })
const row = (id: string, overrides: Partial<OpsRequest> = {}): OpsRequest => ({
  id,
  title: 'Task ' + id,
  createdAt: '2026-09-01T00:00:00.000Z',
  priority: 2,
  skill: 'ui',
  effortPoints: 2,
  unassignedReason: null,
  assignedAgentId: null,
  ...overrides,
})

it('distinguishes missing skills from insufficient capacity', () => {
  const result = assign([agent('X', 0)], [row('a', { skill: 'security' }), row('b')])
  expect(result.unassignedIds).toEqual(['a', 'b'])
  expect(result.changes.map((c) => c.unassignedReason)).toEqual(['no_matching_skill', 'no_capacity'])
})

it('uses the largest remaining balance then lowest ID, allowing an exact fit', () => {
  const pool = [agent('Z', 3), agent('Y', 3), agent('X', 2)]
  const rows = [row('c'), row('b'), row('a')]
  const result = assign(pool, rows)
  expect(result.changes.map((c) => c.assignedAgentId)).toEqual(['Y', 'Z', 'X'])
  expect(assign([...pool].reverse(), [...rows].reverse())).toEqual(result)
  expect(rows.map((r) => r.id)).toEqual(['c', 'b', 'a'])
})

it('orders by priority, then UTC time, then request ID', () => {
  const earlier = '2026-08-31T23:59:59.000Z'
  const result = assign(
    [],
    [row('z', { priority: 1 }), row('b'), row('y', { createdAt: earlier }), row('a')],
  )
  expect(result.unassignedIds).toEqual(['z', 'y', 'a', 'b'])
})

it('deducts already assigned effort across skills without moving old work', () => {
  const existing = row('old', { priority: 3, assignedAgentId: 'X', skill: 'api' })
  const result = assign([agent('X', 3)], [row('new', { priority: 1 }), existing])
  expect(result.changes).toEqual([
    { id: 'new', assignedAgentId: null, unassignedReason: 'no_capacity' },
  ])
})

it('clears a stale reason on success and issues no writes on an unchanged rerun', () => {
  const rows = [row('a', { unassignedReason: 'no_capacity' }), row('b', { skill: 'api' })]
  const first = assign([agent('A')], rows)
  expect(first.changes[0]).toEqual({ id: 'a', assignedAgentId: 'A', unassignedReason: null })
  const next = rows.map((r) => ({ ...r, ...first.changes.find((c) => c.id === r.id) }))
  expect(assign([agent('A')], next)).toEqual({ changes: [], assignedCount: 0, unassignedIds: ['b'] })
})
