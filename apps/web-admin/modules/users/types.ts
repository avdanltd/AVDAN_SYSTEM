import type { UserRole } from '@avdan/types'

export interface AdminUser {
  id: string
  email: string | null
  phone: string | null
  name: string | null
  role: UserRole
  status: string
  created_at: string
}

export interface CreateAdminPayload {
  email: string
  name: string
  phone?: string
  role: 'super_admin' | 'customer_service' | 'sales' | 'logistics' | 'finance' | 'marketing' | 'agent' | 'rider'
}

export interface Hub {
  id: string
  name: string
  active: boolean
  capacity: number
  lat: number | null
  lng: number | null
  address?: string | null
  street?: string | null
  city?: string | null
  lga?: string | null
  state?: string | null
  landmark?: string | null
  description?: string | null
}

export interface CreateHubPayload {
  name: string
  capacity?: number
  lat?: number | null
  lng?: number | null
}
