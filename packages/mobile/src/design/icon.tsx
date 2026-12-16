import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg'

import { iconData } from './icon-data'

export type IconName = keyof typeof iconData | (string & {})


interface IconProps {
  name: IconName
  size?: number
  color: string
  /** Fill the drawing (heart saved, star rated). */
  filled?: boolean
  strokeWidth?: number
}

/** One drawing from the handoff icon set: 1.85 stroke, round caps and joins, currentColor. */
export function Icon({ name, size = 21, color, filled = false, strokeWidth = 1.85 }: IconProps) {
  const els = iconData[name] ?? iconData.info ?? []
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      {els.map(([tag, attrs], i) => {
        const { 'stroke-width': sw, fill, ...rest } = attrs
        // A drawing may pin its own stroke (the verified badge draws its check in white on a
        // filled badge, or sets "none"); everything else strokes in the icon colour.
        const ownStroke = typeof rest.stroke === 'string' ? rest.stroke : undefined
        const common = {
          stroke: ownStroke ?? color,
          strokeWidth: sw ? Number(sw) : strokeWidth,
          strokeLinecap: 'round' as const,
          strokeLinejoin: 'round' as const,
          fill: fill === 'currentColor' ? color : filled ? color : 'none',
        }
        const n = (k: string) => rest[k] as never
        switch (tag) {
          case 'path': return <Path key={i} d={rest.d} {...common} />
          case 'circle': return <Circle key={i} cx={n('cx')} cy={n('cy')} r={n('r')} {...common} />
          case 'ellipse': return <Ellipse key={i} cx={n('cx')} cy={n('cy')} rx={n('rx')} ry={n('ry')} {...common} />
          case 'rect': return <Rect key={i} x={n('x')} y={n('y')} width={n('width')} height={n('height')} rx={n('rx')} {...common} />
          case 'line': return <Line key={i} x1={n('x1')} y1={n('y1')} x2={n('x2')} y2={n('y2')} {...common} />
          case 'polyline': return <Polyline key={i} points={rest.points} {...common} />
          case 'polygon': return <Polygon key={i} points={rest.points} {...common} />
        }
      })}
    </Svg>
  )
}
