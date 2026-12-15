import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { catalogService } from '@/modules/catalog/services/catalog.service'
import { useCatalog } from '@/modules/catalog/hooks/use-catalog'
import { runOperations, type OperationResult } from '@/modules/catalog/lib/run-operations'
import { buildPlan, pruneStaged, type Operation, type Plan, type Staged } from '@/modules/catalog/lib/staged-changes'

export type BulkPhase = 'idle' | 'checking' | 'running' | 'finished'

export interface BulkRun {
  phase: BulkPhase
  /** The operations of the latest run, in order, with their live status. */
  operations: Operation[]
  results: Record<string, OperationResult>
  /** Problems found when the draft was revalidated against the fresh catalogue. Nothing was written. */
  problems: Plan['problems']
  /** The catalogue could not be refreshed, so nothing was written. */
  refreshFailed: boolean
}

const IDLE: BulkRun = { phase: 'idle', operations: [], results: {}, problems: [], refreshFailed: false }

const execute = async (op: Operation) => {
  if (op.field === 'price') await catalogService.updateProduct(op.productId, { price_kobo: op.value as number })
  else if (op.field === 'stock') await catalogService.updateStock(op.productId, { stock_qty: op.value as number })
  else await catalogService.toggleAvailability(op.productId, op.value as boolean)
}

/**
 * Saves staged catalogue edits one product at a time through the existing per-product services
 * (there is no batch endpoint and no atomicity). Every run first refetches and re-diffs, so:
 * stale edits are re-checked, fields the server already holds are skipped, and a retry after a
 * timeout never repeats a write that did land. Only the operations that did not succeed are
 * left in the draft.
 */
export function useBulkApply(staged: Staged, setStaged: (next: Staged) => void) {
  const queryClient = useQueryClient()
  const catalog = useCatalog()
  const [run, setRun] = useState<BulkRun>(IDLE)

  const start = useCallback(async () => {
    setRun({ ...IDLE, phase: 'checking' })
    const fresh = await catalog.refetch()
    if (!fresh.data) {
      setRun({ ...IDLE, phase: 'finished', refreshFailed: true })
      return
    }
    const plan = buildPlan(fresh.data.products, staged)
    if (plan.problems.length > 0) {
      setRun({ ...IDLE, phase: 'finished', problems: plan.problems })
      return
    }
    const ops = plan.operations
    const results: Record<string, OperationResult> = Object.fromEntries(ops.map((o) => [o.key, { status: 'queued' as const }]))
    setRun({ ...IDLE, phase: 'running', operations: ops, results })
    const final = await runOperations(ops, execute, {
      concurrency: 3,
      onUpdate: (key, result) => setRun((r) => ({ ...r, results: { ...r.results, [key]: result } })),
    })
    // Fields already equal on the server were skipped by the plan; writes that landed are done.
    const done = new Set(Object.entries(final).filter(([, r]) => r.status === 'done').map(([k]) => k))
    const skippedEqual = new Set<string>()
    for (const [id, change] of Object.entries(staged)) {
      const p = fresh.data.products.find((x) => x.id === id)
      if (!p) continue
      const keys = (['price', 'stock', 'active'] as const).filter((f) => change[f] !== undefined).map((f) => `${id}:${f}`)
      keys.filter((k) => !ops.some((o) => o.key === k)).forEach((k) => skippedEqual.add(k))
    }
    setStaged(pruneStaged(staged, new Set([...done, ...skippedEqual])))
    setRun((r) => ({ ...r, phase: 'finished', results: final }))
    await queryClient.invalidateQueries({ queryKey: ['vendor-catalog'] })
  }, [catalog, staged, setStaged, queryClient])

  return { run, start, reset: () => setRun(IDLE) }
}
