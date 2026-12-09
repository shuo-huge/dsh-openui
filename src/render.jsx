/**
 * Renderer for OpenUI Lang element trees.
 *
 * The parser hands us plain `ElementNode`s (`{ type: 'element', typeName, props, partial }`),
 * so rendering is a dispatch table over `typeName`. Everything is styled with the
 * Harness theme tokens so the UI belongs to the surrounding conversation.
 */
import { Component, Fragment } from 'react'

const T = {
  layer1: 'var(--dsw-alias-bg-layer-1)',
  layer2: 'var(--dsw-alias-bg-layer-2)',
  border1: 'var(--dsw-alias-border-l1)',
  border2: 'var(--dsw-alias-border-l2)',
  text: 'var(--dsw-alias-label-primary)',
  muted: 'var(--dsw-alias-label-secondary)',
  brand: 'var(--dsw-alias-brand-primary)',
  success: 'var(--dsw-alias-state-success-primary)',
  warn: 'var(--dsw-alias-state-warn-primary)',
  error: 'var(--dsw-alias-state-error-primary)',
  idle: 'var(--dsw-alias-state-idle-primary)',
}

const TONES = {
  info: { color: T.brand, bg: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent)' },
  success: { color: T.success, bg: 'color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent)' },
  warn: { color: T.warn, bg: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 16%, transparent)' },
  danger: { color: T.error, bg: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent)' },
}

const S = {
  root: { display: 'flex', flexDirection: 'column', gap: '10px', color: T.text, fontSize: '13px', lineHeight: 1.55 },
  card: {
    background: T.layer1,
    border: `1px solid ${T.border1}`,
    borderRadius: '10px',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    minWidth: 0,
  },
  cardTitle: { fontSize: '13px', fontWeight: 600, color: T.text },
  stack: { display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 },
  row: { display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'stretch', minWidth: 0 },
  text: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', minWidth: 0 },
  stat: {
    flex: '1 1 120px',
    minWidth: '110px',
    background: T.layer2,
    border: `1px solid ${T.border1}`,
    borderRadius: '9px',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  statLabel: { fontSize: '11px', color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em' },
  statValue: { fontSize: '19px', fontWeight: 600, lineHeight: 1.2, wordBreak: 'break-word' },
  statDelta: { fontSize: '11px', color: T.success },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' },
  th: {
    textAlign: 'left',
    fontWeight: 600,
    color: T.muted,
    padding: '6px 8px',
    borderBottom: `1px solid ${T.border2}`,
    whiteSpace: 'nowrap',
  },
  td: { padding: '6px 8px', borderBottom: `1px solid ${T.border1}`, verticalAlign: 'top', wordBreak: 'break-word' },
  caption: { fontSize: '11px', color: T.muted, marginTop: '6px' },
  list: { margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' },
  track: { height: '6px', borderRadius: '999px', background: T.layer2, border: `1px solid ${T.border1}`, overflow: 'hidden' },
  fill: { height: '100%', background: T.brand, borderRadius: '999px' },
  callout: { border: `1px solid ${T.border1}`, borderLeft: '3px solid', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '2px' },
  calloutTitle: { fontWeight: 600 },
  barRow: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 },
  barLabel: { width: '76px', flex: '0 0 76px', fontSize: '11.5px', color: T.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  barValue: { width: '52px', flex: '0 0 52px', fontSize: '11.5px', color: T.muted, textAlign: 'right' },
  code: {
    margin: 0,
    padding: '10px',
    borderRadius: '8px',
    background: T.layer2,
    border: `1px solid ${T.border1}`,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '12px',
    overflowX: 'auto',
    whiteSpace: 'pre',
  },
  divider: { border: 0, borderTop: `1px solid ${T.border1}`, margin: '2px 0', width: '100%' },
  unknown: { fontSize: '11.5px', color: T.muted, border: `1px dashed ${T.border1}`, borderRadius: '6px', padding: '2px 6px' },
}

function text(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function asArray(value) {
  if (Array.isArray(value)) return value
  if (value === null || value === undefined) return []
  return [value]
}

function tone(name) {
  return TONES[String(name ?? 'info').toLowerCase()] ?? TONES.info
}

function children(props, key) {
  return asArray(props.children).map((child, index) => renderNode(child, `${key}.${index}`))
}

/** Dispatch one element node (or scalar child) to its renderer. */
export function renderNode(node, key) {
  if (node === null || node === undefined) return null
  if (Array.isArray(node)) return node.map((child, index) => renderNode(child, `${key}.${index}`))
  if (typeof node !== 'object') {
    const value = text(node)
    return value === '' ? null : <span key={key}>{value}</span>
  }
  const renderer = RENDERERS[node.typeName]
  const props = node.props ?? {}
  const element = renderer ? renderer(props, key) : (
    <span key={key} style={S.unknown}>{`unsupported: ${String(node.typeName)}`}</span>
  )
  if (node.partial) {
    return <Fragment key={key}>{element}</Fragment>
  }
  return element
}

const RENDERERS = {
  Root: (props, key) => <div key={key} style={S.root}>{children(props, key)}</div>,

  Card: (props, key) => (
    <div key={key} style={S.card}>
      {text(props.title) !== '' && <div style={S.cardTitle}>{text(props.title)}</div>}
      <div style={S.stack}>{children(props, key)}</div>
    </div>
  ),

  Row: (props, key) => <div key={key} style={S.row}>{children(props, key)}</div>,

  Heading: (props, key) => {
    const level = Number(props.level) || 2
    const size = level === 1 ? '16px' : level === 3 ? '13px' : '14.5px'
    return <div key={key} style={{ ...S.text, fontSize: size, fontWeight: 600 }}>{text(props.text)}</div>
  },

  Text: (props, key) => <div key={key} style={S.text}>{text(props.text)}</div>,

  Badge: (props, key) => {
    const palette = tone(props.tone)
    return (
      <span
        key={key}
        style={{
          display: 'inline-block',
          alignSelf: 'flex-start',
          padding: '1px 8px',
          borderRadius: '999px',
          fontSize: '11.5px',
          color: palette.color,
          background: palette.bg,
          border: '1px solid currentColor',
        }}
      >
        {text(props.text)}
      </span>
    )
  },

  Stat: (props, key) => (
    <div key={key} style={S.stat}>
      <div style={S.statLabel}>{text(props.label)}</div>
      <div style={S.statValue}>{text(props.value)}</div>
      {text(props.delta) !== '' && <div style={S.statDelta}>{text(props.delta)}</div>}
    </div>
  ),

  Table: (props, key) => {
    const columns = asArray(props.columns)
    const rows = asArray(props.rows)
    return (
      <div key={key} style={{ minWidth: 0 }}>
        <table style={S.table}>
          {columns.length > 0 && (
            <thead>
              <tr>{columns.map((column, index) => <th key={index} style={S.th}>{text(column)}</th>)}</tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {asArray(row).map((cell, cellIndex) => (
                  <td key={cellIndex} style={S.td}>{typeof cell === 'object' ? renderNode(cell, `${key}.${rowIndex}.${cellIndex}`) : text(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {text(props.caption) !== '' && <div style={S.caption}>{text(props.caption)}</div>}
      </div>
    )
  },

  Bullets: (props, key) => (
    <div key={key} style={S.stack}>
      {text(props.title) !== '' && <div style={{ fontWeight: 600 }}>{text(props.title)}</div>}
      <ul style={S.list}>
        {asArray(props.items).map((item, index) => (
          <li key={index}>{typeof item === 'object' ? renderNode(item, `${key}.li.${index}`) : text(item)}</li>
        ))}
      </ul>
    </div>
  ),

  Progress: (props, key) => {
    const raw = Number(props.value)
    const value = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0
    return (
      <div key={key} style={{ ...S.stack, gap: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: T.muted }}>
          <span>{text(props.label)}</span>
          <span>{`${Math.round(value)}%`}</span>
        </div>
        <div style={S.track}>
          <div style={{ ...S.fill, width: `${value}%` }} />
        </div>
      </div>
    )
  },

  Callout: (props, key) => {
    const palette = tone(props.tone)
    return (
      <div key={key} style={{ ...S.callout, borderLeftColor: palette.color }}>
        {text(props.title) !== '' && <div style={{ ...S.calloutTitle, color: palette.color }}>{text(props.title)}</div>}
        <div style={S.text}>{text(props.text)}</div>
      </div>
    )
  },

  Divider: (_props, key) => <hr key={key} style={S.divider} />,

  BarChart: (props, key) => {
    const points = asArray(props.data)
      .filter(point => point && typeof point === 'object')
      .map(point => ({ label: text(point.label), value: Number(point.value) }))
      .filter(point => Number.isFinite(point.value))
    const max = points.reduce((peak, point) => Math.max(peak, Math.abs(point.value)), 0) || 1
    return (
      <div key={key} style={{ ...S.stack, gap: '6px' }}>
        {text(props.title) !== '' && <div style={{ fontWeight: 600 }}>{text(props.title)}</div>}
        {points.map((point, index) => (
          <div key={index} style={S.barRow}>
            <span style={S.barLabel} title={point.label}>{point.label}</span>
            <div style={{ ...S.track, flex: '1 1 auto', height: '10px' }}>
              <div style={{ ...S.fill, width: `${Math.max(2, (Math.abs(point.value) / max) * 100)}%` }} />
            </div>
            <span style={S.barValue}>{String(point.value)}</span>
          </div>
        ))}
      </div>
    )
  },

  Code: (props, key) => (
    <pre key={key} style={S.code} data-lang={text(props.lang) || undefined}>{text(props.text)}</pre>
  ),
}

/** Catches a renderer bug so one bad program cannot blank the Chat slot. */
export class RenderBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: null }
  }

  static getDerivedStateFromError(error) {
    return { failed: String(error?.message ?? error) }
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null
    return this.props.children
  }
}

/** Render a parse result, or nothing when the program has no entry yet. */
export function ProgramView({ result, labels }) {
  const root = result?.root
  if (!root) return null
  return (
    <RenderBoundary fallback={<span style={S.unknown}>{labels.renderFailed}</span>}>
      {renderNode(root, 'root')}
    </RenderBoundary>
  )
}
