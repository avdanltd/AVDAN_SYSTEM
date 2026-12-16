export function initials(name: string | null | undefined): string {
  return (name ?? 'A').split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

export function roleLabel(role: string | null | undefined): string {
  return role === 'admin' ? 'Administrator' : role === 'support' ? 'Support' : ''
}
