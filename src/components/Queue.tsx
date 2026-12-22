'use client'

import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, GitFork, Plus, UserRound, X } from 'lucide-react'
import type { Agent, CreateRequestInput, OpsRequest, RunSummary } from '../domain/types'
import type { Fields } from '../domain/validation'
import RequestForm from './RequestForm'
import QueueTable, { Capacity, defaults, matches, reasons } from './QueueTable'

type Snapshot = { agents: Agent[]; requests: OpsRequest[] }
type Notice = { created: OpsRequest } | { summary: RunSummary }

async function readQueue(): Promise<Snapshot> {
  const [agents, requests] = await Promise.all([
    fetch('/api/agents', { cache: 'no-store' }),
    fetch('/api/requests', { cache: 'no-store' }),
  ])
  if (!agents.ok || !requests.ok) throw new Error('Could not load the queue.')
  return { agents: (await agents.json()).agents, requests: (await requests.json()).requests }
}

function Summary({ summary, requests }: { summary: RunSummary; requests: OpsRequest[] }) {
  const pending = requests.filter((r) => summary.unassignedIds.includes(r.id))
  return (
    <div>
      <strong>
        {summary.assignedCount} newly assigned · {summary.unassignedIds.length} unassigned
      </strong>
      <span className="scope">Full queue</span>
      {Object.entries(reasons).map(([code, text]) => {
        const ids = pending.filter((r) => r.unassignedReason === code).map((r) => r.id)
        return (
          ids.length > 0 && (
            <span key={code} className="why">
              {ids.join(', ')} — {text.toLowerCase()}
            </span>
          )
        )
      })}
    </div>
  )
}

export default function Queue() {
  const [data, setData] = useState<Snapshot | null>(null)
  const [filters, setFilters] = useState(defaults)
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState<'run' | 'create' | 'load' | null>('load')

  useEffect(() => {
    let active = true
    readQueue()
      .then((snapshot) => {
        if (active) setData(snapshot)
      })
      .catch(() => {
        if (active) setFailure('Could not load the queue.')
      })
      .finally(() => {
        if (active) setBusy(null)
      })
    return () => {
      active = false
    }
  }, [])

  async function refresh(result?: Notice) {
    setBusy('load')
    try {
      setData(await readQueue())
      setFailure('')
      setNotice(result ?? null)
    } catch {
      setFailure(
        result ? 'Changes saved. Refresh the queue to see them.' : 'Could not refresh the queue.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function mutate(input?: CreateRequestInput): Promise<Fields | undefined> {
    setBusy(input ? 'create' : 'run')
    setNotice(null)
    try {
      const response = input
        ? await fetch('/api/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(input),
          })
        : await fetch('/api/assignments/run', { method: 'POST' })
      const body = await response.json()
      if (!response.ok) {
        setBusy(null)
        if (input) return body.error.fields || { body: body.error.message }
        setFailure(body.error.message)
        return
      }
      if (input) setShowForm(false)
      await refresh(input ? { created: body.request } : { summary: body })
    } catch {
      setBusy(null)
      const message = 'Could not confirm the save. Refresh the queue before trying again.'
      setFailure(message)
      if (input) return { body: message }
    }
  }

  const { agents, requests } = data ?? { agents: [], requests: [] }
  const assigned = requests.filter((r) => r.assignedAgentId).length
  const disabled = !!busy || !data || !!failure
  return (
    <>
      <header>
        <div className="wrap between">
          <div className="brand">
            <svg width="29" height="29" viewBox="0 0 30 30" fill="currentColor" aria-hidden="true">
              <path d="M5 3h25l-4 6H1zm0 9h19l-4 6H1zm0 9h13l-4 6H1z" />
            </svg>
            QuickOps
          </div>
          <div className="account">
            <span className={'connection' + (failure || !data ? ' offline' : '')}>
              {failure ? 'Refresh needed' : !data ? 'Connecting' : 'Connected'}
            </span>
            <span className="user">
              <UserRound />
            </span>
            Coordinator
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="between heading">
          <div>
            <h1>Ops Queue</h1>
            <p className="stats">
              {data ? (
                <>
                  {requests.length} requests <span>·</span> {assigned} assigned <span>·</span>{' '}
                  {requests.length - assigned} unassigned
                </>
              ) : (
                'Request triage and assignment'
              )}
            </p>
          </div>
          <div className="actions">
            <button disabled={disabled} onClick={() => setShowForm(true)}>
              <Plus />
              New request
            </button>
            <button disabled={disabled} className="primary" onClick={() => mutate()}>
              <GitFork className="fork" />
              {busy === 'run' ? 'Assigning…' : 'Run assignment'}
            </button>
          </div>
        </div>
        {data && <Capacity agents={agents} requests={requests} />}
        {failure && (
          <div role="alert" className="notice failure">
            <CircleAlert />
            {failure}
            <button disabled={!!busy} onClick={() => refresh()}>
              Refresh queue
            </button>
          </div>
        )}
        <div role="status" aria-live="polite">
          {notice && (
            <div className="notice">
              <CircleCheck />
              {'summary' in notice ? (
                <Summary summary={notice.summary} requests={requests} />
              ) : (
                <div>
                  Request <strong>{notice.created.id}</strong> created.
                  {!matches(notice.created, filters) && (
                    <>
                      {' '}
                      Hidden by filters.{' '}
                      <button className="reset" onClick={() => setFilters(defaults)}>
                        Show request
                      </button>
                    </>
                  )}
                </div>
              )}
              <button className="icon" onClick={() => setNotice(null)} aria-label="Dismiss">
                <X />
              </button>
            </div>
          )}
        </div>
        <QueueTable
          agents={agents}
          requests={requests}
          loaded={!!data}
          error={!!failure}
          filters={filters}
          change={setFilters}
        />
        {showForm && (
          <RequestForm saving={busy === 'create'} close={() => setShowForm(false)} save={mutate} />
        )}
      </main>
    </>
  )
}
