import type { Operation } from './staged-changes'

export type OperationStatus = 'queued' | 'running' | 'done' | 'failed' | 'unknown' | 'skipped'
export interface OperationResult {
  status: OperationStatus
  message?: string
}

type Failure = 'auth' | 'rejected' | 'unknown'

/** 401/403: stop everything. Any other HTTP status: the server refused this write. No status at all: we do not know whether it landed. */
export function classifyFailure(error: unknown): Failure {
  const status = (error as { status?: unknown } | null)?.status
  if (status === 401 || status === 403) return 'auth'
  return typeof status === 'number' ? 'rejected' : 'unknown'
}

/**
 * Runs the writes with limited concurrency. A product's own writes run one after another (they hit
 * the same row); different products run in parallel. Stops on lost authorisation. Never throws:
 * every operation ends with a recorded status so only failed ones need retrying.
 */
export async function runOperations(
  operations: Operation[],
  execute: (op: Operation) => Promise<void>,
  options: { concurrency?: number; onUpdate?: (key: string, result: OperationResult) => void } = {},
): Promise<Record<string, OperationResult>> {
  const results: Record<string, OperationResult> = {}
  const set = (key: string, result: OperationResult) => {
    results[key] = result
    options.onUpdate?.(key, result)
  }
  const groups = new Map<string, Operation[]>()
  for (const op of operations) {
    set(op.key, { status: 'queued' })
    groups.set(op.productId, [...(groups.get(op.productId) ?? []), op])
  }
  const queue = [...groups.values()]
  let stopped = false

  async function worker() {
    for (;;) {
      const group = queue.shift()
      if (!group) return
      for (const op of group) {
        if (stopped) {
          set(op.key, { status: 'skipped', message: 'Not attempted: your access changed. Sign in again, then retry.' })
          continue
        }
        set(op.key, { status: 'running' })
        try {
          await execute(op)
          set(op.key, { status: 'done' })
        } catch (error) {
          const kind = classifyFailure(error)
          const message = error instanceof Error ? error.message : 'Could not save.'
          if (kind === 'auth') {
            stopped = true
            set(op.key, { status: 'failed', message: 'Your access changed, so saving stopped.' })
          } else if (kind === 'unknown') {
            set(op.key, { status: 'unknown', message: 'No answer from the server. It will be checked before any retry.' })
          } else set(op.key, { status: 'failed', message })
        }
      }
    }
  }

  const workers = Math.max(1, Math.min(options.concurrency ?? 3, queue.length))
  await Promise.all(Array.from({ length: workers }, worker))
  return results
}
