import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GET as getAgents } from '../src/app/api/agents/route'
import { GET, POST } from '../src/app/api/requests/route'
import { POST as run } from '../src/app/api/assignments/run/route'
import { openDatabase } from '../src/server/db'
import { listRequests, runAssignment } from '../src/server/queue'
import { assign } from '../src/domain/assign'
import type { OpsRequest } from '../src/domain/types'

let dir: string
let file: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ops-test-'))
  file = join(dir, 'test.sqlite')
  vi.stubEnv('OPS_DB_PATH', file)
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { force: true, recursive: true })
})
const valid = { title: '  Review menu  ', priority: 1, skill: 'ui', effortPoints: 1 }
const post = (body: unknown, type = 'application/json') =>
  POST(
    new Request('http://localhost/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
const rows = async (): Promise<OpsRequest[]> => (await GET().json()).requests

it('seeds once, persists exact assignments and keeps the next run unchanged', async () => {
  const { agents } = await getAgents().json()
  const original = await rows()
  expect(agents).toHaveLength(3)
  expect(original).toHaveLength(9)
  expect(original.every((r) => !r.assignedAgentId && !r.unassignedReason)).toBe(true)
  const unassignedIds = ['R105', 'R106', 'R108']
  expect(await run().json()).toEqual({ assignedCount: 6, unassignedIds })
  const saved = await rows()
  expect(Object.fromEntries(saved.map((r) => [r.id, r.assignedAgentId ?? r.unassignedReason]))).toEqual(
    {
      R101: 'A2',
      R102: 'A1',
      R103: 'A3',
      R104: 'A2',
      R105: 'no_matching_skill',
      R106: 'no_capacity',
      R107: 'A1',
      R108: 'no_capacity',
      R109: 'A2',
    },
  )
  expect(assign([...agents].reverse(), [...original].reverse())).toEqual(assign(agents, original))
  expect(await run().json()).toEqual({ assignedCount: 0, unassignedIds })
  expect(await rows()).toEqual(saved)

  const created = await post(valid)
  expect(created.status).toBe(201)
  const { request } = await created.json()
  expect(request).toMatchObject({ title: 'Review menu', assignedAgentId: null, unassignedReason: null })
  expect(new Date(request.createdAt).toISOString()).toBe(request.createdAt)
  expect(await run().json()).toEqual({ assignedCount: 1, unassignedIds })
  const db = openDatabase(file)
  try {
    const current = listRequests(db)
    expect(current.filter((r) => r.id !== request.id)).toEqual(saved)
    expect(current.find((r) => r.id === request.id)?.assignedAgentId).toBe('A3')
  } finally {
    db.close()
  }
})

it('rolls back all changes when a later update fails', () => {
  const db = openDatabase(file)
  try {
    const before = listRequests(db)
    db.exec(`CREATE TEMP TRIGGER fail_update BEFORE UPDATE ON requests
      WHEN OLD.id = 'R103' BEGIN SELECT RAISE(ABORT,'test interruption'); END`)
    expect(() => runAssignment(db)).toThrow(/test interruption/)
    expect(listRequests(db)).toEqual(before)
  } finally {
    db.close()
  }
})

it('handles malformed JSON and unsupported media types', async () => {
  expect((await post('{')).status).toBe(400)
  expect((await post(valid, 'text/plain')).status).toBe(415)
  expect(await rows()).toHaveLength(9)
})

it.each([
  { title: ' ab ' },
  { title: ' ' },
  { title: 'x'.repeat(121) },
  { priority: 0 },
  { priority: 4 },
  { priority: '1' },
  { priority: 1.5 },
  { effortPoints: 0 },
  { effortPoints: 6 },
  { effortPoints: '1' },
  { effortPoints: 1.2 },
  { effortPoints: true },
  { skill: 'ops' },
  { skill: null },
  { assignedAgentId: 'A2' },
  { id: 'R100' },
  { createdAt: 'now' },
  { unassignedReason: null },
])('rejects bad fields %j without writing', async (patch) => {
  const response = await post({ ...valid, ...patch })
  expect(response.status).toBe(422)
  expect((await response.json()).error.fields).toBeDefined()
  expect(await rows()).toHaveLength(9)
})

it('rejects missing fields, null and arrays', async () => {
  for (const bad of [null, [], {}]) expect((await post(bad)).status).toBe(422)
  expect(await rows()).toHaveLength(9)
})

it('accepts boundary values, generates distinct IDs and permits security', async () => {
  const first = await post({ ...valid, title: 'abc', skill: 'security' })
  const second = await post({ ...valid, title: 'x'.repeat(120), priority: 3, effortPoints: 5 })
  expect([first.status, second.status]).toEqual([201, 201])
  expect((await first.json()).request.id).not.toBe((await second.json()).request.id)
  expect(await rows()).toHaveLength(11)
})
