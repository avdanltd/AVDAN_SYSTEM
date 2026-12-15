import { apiClient } from '@/lib/api-client'

export interface SlowOrder {
  id: string
  ref: string
  minutes_waiting: number
  total_kobo: number
}

export interface RoutineCheck {
  due: boolean
  confirmed_at: string | null
  slow_orders: SlowOrder[]
}

export const routineCheckService = {
  get: () => apiClient.get<RoutineCheck>('/vendors/me/routine-check'),
  confirm: (items: string[]) => apiClient.post<RoutineCheck>('/vendors/me/routine-check/confirm', { items }),
  snooze: () => apiClient.post<RoutineCheck>('/vendors/me/routine-check/snooze', {}),
}
