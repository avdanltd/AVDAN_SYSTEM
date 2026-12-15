import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import {
  Btn,
  Chip,
  LinkBtn,
  Notice,
  Sheet,
  Txt,
  formatKobo,
  optionLabel,
  unitsLeft,
} from '@avdan/mobile'

import type { Product } from '../types'

/** Display swatches for the colour names the handoff uses. Unknown names simply show no dot. */
const SWATCH: Record<string, string> = {
  white: '#fafafa',
  'slate blue': '#627f9d',
  charcoal: '#4e5865',
  sand: '#e2caa3',
  black: '#101217',
  olive: '#788047',
  lilac: '#a791b7',
  navy: '#183764',
  wine: '#782c43',
  brown: '#754324',
  green: '#47875a',
  coral: '#ed795e',
  red: '#c0392b',
  blue: '#2f6fdb',
  grey: '#8a919c',
  gray: '#8a919c',
  pink: '#e58fb1',
  yellow: '#f1c40f',
  orange: '#e67e22',
  purple: '#70449d',
  cream: '#f3ead2',
  gold: '#c9a227',
  silver: '#c0c4cc',
}

export function swatchFor(name: string): string | undefined {
  return SWATCH[name.trim().toLowerCase()]
}

type Kind = 'size' | 'colour'

interface PickerProps {
  product: Product
  size: string | null
  color: string | null
  onSize: (size: string) => void
  onColor: (color: string) => void
}

const TITLE_SIZE = { size: 'Size', option: 'Unit' } as const

/** Whether a size (or colour) is sold out given the other half of the choice. */
function out(product: Product, kind: Kind, value: string, size: string | null, color: string | null): boolean {
  return (kind === 'size' ? unitsLeft(product, value, color) : unitsLeft(product, size, value)) === 0
}

/** Price of a size/unit option, or undefined when it shares the product price. */
function optionPrice(product: Product, size: string): number | undefined {
  return product.size_prices?.[size]?.price_kobo
}

/** Inline rails for size/unit and colour, each with a "See all" link that opens the full sheet. */
export function OptionRails({ product, size, color, onSize, onColor, highlight }: PickerProps & { highlight: boolean }) {
  const [sheet, setSheet] = useState<Kind | null>(null)
  const sizes = product.sizes ?? []
  const colours = product.colors ?? []
  const kind = optionLabel(sizes)
  const sizeTitle = TITLE_SIZE[kind]

  const rail = (k: Kind, options: string[], value: string | null, onPick: (v: string) => void, title: string, all: string) => (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="title" color={highlight && !value ? 'red' : 'ink'}>
          {value ? `${title}: ${value}` : `Choose ${k === 'size' && kind === 'option' ? 'an option' : k === 'size' ? 'your size' : 'a colour'}`}
        </Txt>
        {options.length > 4 ? <LinkBtn label={all} iconRight="right" onPress={() => setSheet(k)} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingRight: 18 }} keyboardShouldPersistTaps="handled">
        {options.map((o) => (
          <Chip
            key={o}
            label={o}
            swatch={k === 'colour' ? swatchFor(o) : undefined}
            selected={value === o}
            disabled={out(product, k, o, size, color)}
            accessibilityLabel={out(product, k, o, size, color) ? `${title} ${o}, sold out` : `${title} ${o}`}
            onPress={() => onPick(o)}
          />
        ))}
      </ScrollView>
    </View>
  )

  return (
    <View style={{ gap: 16 }}>
      {sizes.length > 0 ? rail('size', sizes, size, onSize, sizeTitle, 'See all') : null}
      {colours.length > 0 ? rail('colour', colours, color, onColor, 'Colour', 'All colours') : null}
      <OptionSheet kind={sheet} onClose={() => setSheet(null)} product={product} size={size} color={color} onSize={onSize} onColor={onColor} />
    </View>
  )
}

/** Every option for one attribute in a wrapping list, with the price and stock note, then Confirm. */
function OptionSheet({ kind, onClose, product, size, color, onSize, onColor }: PickerProps & { kind: Kind | null; onClose: () => void }) {
  const sizes = product.sizes ?? []
  const colours = product.colors ?? []
  const unit = optionLabel(sizes) === 'option'
  const options = kind === 'colour' ? colours : sizes
  const title = kind === 'colour' ? 'Choose a colour' : unit ? 'Choose a unit' : 'Choose a size'
  const [draft, setDraft] = useState<string | null>(null)
  const current = kind === 'colour' ? color : size
  const picked = draft ?? current

  const close = () => {
    setDraft(null)
    onClose()
  }
  const confirm = () => {
    if (picked) (kind === 'colour' ? onColor : onSize)(picked)
    close()
  }
  const price = kind === 'size' && picked ? optionPrice(product, picked) : undefined

  return (
    <Sheet visible={kind !== null} title={title} onClose={close}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
        {options.map((o) => {
          const sold = kind ? out(product, kind, o, size, color) : false
          return (
            <Chip
              key={o}
              label={o}
              swatch={kind === 'colour' ? swatchFor(o) : undefined}
              selected={picked === o}
              disabled={sold}
              accessibilityLabel={sold ? `${o}, sold out` : o}
              onPress={() => setDraft(o)}
            />
          )
        })}
      </View>
      {price !== undefined ? (
        <Txt color="muted">{`${picked}: ${formatKobo(price)}`}</Txt>
      ) : null}
      <Notice icon="info" tone="info">The price and available stock depend on your selection.</Notice>
      <Btn label="Confirm selection" disabled={!picked} onPress={confirm} />
    </Sheet>
  )
}
