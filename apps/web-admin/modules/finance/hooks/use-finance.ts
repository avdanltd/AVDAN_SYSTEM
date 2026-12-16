import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { financeService, type Period } from '../services/finance.service'
import type { FinanceKind } from '../types'

/** Stands in while the chosen dates are not yet a valid period: nothing is requested. */
const NO_PERIOD: Period = { start: '', end: '' }

export function useFinanceSummary(p: Period | null) {
  return useQuery({
    queryKey: ['finance-summary', p],
    queryFn: () => financeService.summary(p ?? NO_PERIOD),
    enabled: p !== null,
    placeholderData: keepPreviousData,
  })
}

export function usePendingRelease(p: Period, enabled: boolean) {
  return useQuery({
    queryKey: ['finance-pending', p],
    queryFn: () => financeService.pending(p),
    enabled,
  })
}

export function useFinancePeople(kind: FinanceKind, p: Period | null, search: string) {
  return useQuery({
    queryKey: ['finance-people', kind, p, search],
    queryFn: () => financeService.people(kind, p ?? NO_PERIOD, search || undefined),
    enabled: p !== null,
    placeholderData: keepPreviousData,
  })
}

export function useFinancePerson(kind: FinanceKind, userId: string, p: Period | null) {
  return useQuery({
    queryKey: ['finance-person', kind, userId, p],
    queryFn: () => financeService.person(kind, userId, p ?? NO_PERIOD),
    enabled: p !== null,
  })
}
