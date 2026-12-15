'use client'

import { Download } from 'lucide-react'
import { Button, Card, CardContent, Input, Label, cn } from '@avdan/ui'
import { WALLET_RANGE_LABELS, type WalletRangePreset, type WalletRangeValue } from '@avdan/types'

const PRESETS = Object.keys(WALLET_RANGE_LABELS) as WalletRangePreset[]

export function RangeBar({
  range,
  onChange,
  onExport,
  exporting,
  exportDisabled,
}: {
  range: WalletRangeValue
  onChange: (range: WalletRangeValue) => void
  onExport: () => void
  exporting: boolean
  exportDisabled: boolean
}) {
  return (
    <Card className="shadow-card">
      <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:flex-wrap lg:items-end">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Reporting period">
          {PRESETS.map((preset) => {
            const selected = range.preset === preset
            return (
              <Button
                key={preset}
                type="button"
                variant={selected ? 'default' : 'outline'}
                aria-pressed={selected}
                className={cn('min-h-11 px-4')}
                onClick={() => onChange({ ...range, preset })}
              >
                {WALLET_RANGE_LABELS[preset]}
              </Button>
            )
          })}
        </div>
        {range.preset === 'custom' && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="wallet-from" className="text-xs">From</Label>
              <Input
                id="wallet-from"
                type="date"
                className="min-h-11"
                value={range.customFrom}
                max={range.customTo || undefined}
                onChange={(e) => onChange({ ...range, customFrom: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wallet-to" className="text-xs">To</Label>
              <Input
                id="wallet-to"
                type="date"
                className="min-h-11"
                value={range.customTo}
                min={range.customFrom || undefined}
                onChange={(e) => onChange({ ...range, customTo: e.target.value })}
              />
            </div>
          </div>
        )}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 lg:ml-auto"
          onClick={onExport}
          disabled={exporting || exportDisabled}
        >
          <Download className="mr-2 h-4 w-4" aria-hidden />
          {exporting ? 'Preparing CSV…' : 'Download CSV'}
        </Button>
      </CardContent>
    </Card>
  )
}
