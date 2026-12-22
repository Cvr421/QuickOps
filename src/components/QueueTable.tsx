import {
  Ban,
  ChevronDown,
  CircleDashed,
  CodeXml,
  Database,
  LayoutPanelLeft,
  ListFilter,
  ShieldCheck,
  TimerOff,
  UserRound,
} from 'lucide-react'
import type { Agent, OpsRequest, Priority } from '../domain/types'
import { usedPoints } from '../domain/capacity'
import { skillNames } from './RequestForm'

export const reasons = {
  no_capacity: 'Not enough capacity',
  no_matching_skill: 'No agent has this skill',
}
const icons = { api: CodeXml, ui: LayoutPanelLeft, data: Database, security: ShieldCheck }
const levels = { 1: 'High', 2: 'Medium', 3: 'Low' }
type Rows = { agents: Agent[]; requests: OpsRequest[] }

function Avatar({ agent, index }: { agent: Agent; index: number }) {
  return (
    <span aria-hidden className={'avatar tone' + (index % 3)}>
      {agent.name.charAt(0)}
    </span>
  )
}

export function Capacity({ agents, requests }: Rows) {
  const used = usedPoints(requests)
  return (
    <section aria-label="Agent capacity" className="agents">
      {agents.map((agent, i) => {
        const points = used.get(agent.id) ?? 0
        return (
          <article className={'agent tone' + (i % 3)} key={agent.id}>
            <div className="between">
              <div className="identity">
                <Avatar agent={agent} index={i} />
                <div>
                  <strong>{agent.name}</strong>
                  <small>{agent.skills.map((s) => skillNames[s]).join(' · ')}</small>
                </div>
              </div>
              <div className="points">
                <b>{points}</b> / {agent.capacity} pts <span>used</span>
              </div>
            </div>
            <div className="track" aria-hidden>
              {Array.from({ length: agent.capacity }, (_, j) => (
                <span key={j} className={j < points ? 'used' : ''} />
              ))}
            </div>
          </article>
        )
      })}
    </section>
  )
}

export type Filters = { priority: string; assignment: string }
export const defaults: Filters = { priority: '', assignment: '' }

export function matches(row: OpsRequest, filters: Filters) {
  const status = row.assignedAgentId ? 'assigned' : 'unassigned'
  return (
    (!filters.priority || filters.priority === String(row.priority)) &&
    (!filters.assignment || filters.assignment === status)
  )
}

function PriorityTag({ level }: { level: Priority }) {
  return (
    <span className={'priority p' + level}>
      <span className="bars" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      P{level} · {levels[level]}
    </span>
  )
}

function Assignment({ row, agents }: { row: OpsRequest; agents: Agent[] }) {
  const index = agents.findIndex((agent) => agent.id === row.assignedAgentId)
  if (index >= 0)
    return (
      <span className="owner">
        <Avatar agent={agents[index]} index={index} />
        {agents[index].name}
      </span>
    )
  if (!row.unassignedReason)
    return (
      <span className="pending">
        <CircleDashed />
        Pending assignment
      </span>
    )
  const Icon = row.unassignedReason === 'no_capacity' ? TimerOff : Ban
  return (
    <span className="reason">
      <Icon />
      {reasons[row.unassignedReason]}
    </span>
  )
}

interface Props extends Rows {
  filters: Filters
  change: (filters: Filters) => void
  loaded: boolean
  error: boolean
}

export default function QueueTable({ requests, agents, filters, change, loaded, error }: Props) {
  const visible = requests.filter((row) => matches(row, filters))
  const filtered = Boolean(filters.priority || filters.assignment)
  return (
    <section className="panel" aria-label="Request queue">
      <div className="between toolbar">
        <h2>
          Requests{' '}
          <span className="count">
            {filtered ? visible.length + ' of ' : ''}
            {requests.length}
          </span>
        </h2>
        <div className="filters">
          {filtered && (
            <button className="reset" onClick={() => change(defaults)}>
              Clear filters
            </button>
          )}
          <label className="picker">
            <ListFilter />
            <select
              aria-label="Priority filter"
              value={filters.priority}
              onChange={(e) => change({ ...filters, priority: e.target.value })}
            >
              <option value="">All priorities</option>
              <option value="1">P1 · High</option>
              <option value="2">P2 · Medium</option>
              <option value="3">P3 · Low</option>
            </select>
            <ChevronDown />
          </label>
          <label className="picker">
            <UserRound />
            <select
              aria-label="Assignment filter"
              value={filters.assignment}
              onChange={(e) => change({ ...filters, assignment: e.target.value })}
            >
              <option value="">All assignments</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
            <ChevronDown />
          </label>
        </div>
      </div>
      {!visible.length ? (
        <div className="empty">
          {!loaded
            ? error
              ? 'Queue unavailable'
              : 'Loading queue…'
            : filtered
              ? 'No requests match these filters.'
              : 'No requests yet. Create a request to get started.'}
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Request</th>
              <th>Priority</th>
              <th>Skill</th>
              <th>Effort</th>
              <th>Assignment</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const Icon = icons[row.skill]
              return (
                <tr key={row.id}>
                  <th scope="row">
                    <span className="request">
                      <span className="id">{row.id}</span>
                      {row.title}
                    </span>
                  </th>
                  <td>
                    <PriorityTag level={row.priority} />
                  </td>
                  <td>
                    <span className="skill">
                      <Icon />
                      {skillNames[row.skill]}
                    </span>
                  </td>
                  <td className="effort">
                    {row.effortPoints} {row.effortPoints === 1 ? 'pt' : 'pts'}
                  </td>
                  <td>
                    <Assignment row={row} agents={agents} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
