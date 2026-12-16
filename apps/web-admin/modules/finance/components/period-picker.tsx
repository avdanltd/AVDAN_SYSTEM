'use client'

import { RefreshCw } from 'lucide-react'
import { Button, Input } from '@avdan/ui'

import { PRESETS, todayLagos, type PresetKey } from '../lib/period'

interface Props {
  preset: PresetKey
  from: string
  to: string
  onPreset: (p: PresetKey) => void
  onFrom: (v: string) => void
  onTo: (v: string) => void
  onRefresh: () => void
}

export function PeriodPicker({ preset, from, to, onPreset, onFrom, onTo, onRefresh }: Props) {
  const today = todayLagos()
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Time period">
        {PRESETS.map((p) => (
          <Button
            key={p.key}
            size="sm"
            variant="outline"
            aria-pressed={preset === p.key}
            className={
              preset === p.key
                ? 'min-h-11 rounded-[10px] border-info bg-info-muted font-bold text-info hover:bg-info-muted hover:text-info'
                : 'min-h-11 rounded-[10px] bg-card font-bold text-muted-foreground'
            }
            onClick={() => onPreset(p.key)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-bold text-muted-foreground">
            From
            <Input type="date" value={from} max={to || today} onChange={(e) => onFrom(e.target.value)} className="mt-1 h-11 w-40 bg-card" />
          </label>
          <label className="text-xs font-bold text-muted-foreground">
            To
            <Input type="date" value={to} min={from} max={today} onChange={(e) => onTo(e.target.value)} className="mt-1 h-11 w-40 bg-card" />
          </label>
        </div>
      )}
      <Button size="sm" variant="ghost" className="min-h-11 gap-1.5 font-bold sm:ml-auto" onClick={onRefresh}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        Refresh
      </Button>
    </div>
  )
}
