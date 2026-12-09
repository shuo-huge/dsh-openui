/**
 * Web half of the OpenUI bundle.
 *
 * It registers one layer on the Chat Markdown fence slot for the `openui`
 * language: a fenced program is parsed with the real lang-core parser and
 * rendered as native Harness UI, streaming included. When a program has no
 * entry yet or fails to render, the original code block stays visible.
 */
import { useMemo, useState } from 'react'
import { createParser } from '@openuidev/lang-core'
import { LIBRARY_SCHEMA, ROOT_COMPONENT, FENCE_LANGUAGE } from '../shared/library.mjs'
import { ProgramView, RenderBoundary } from './render.jsx'

const parser = createParser(LIBRARY_SCHEMA, ROOT_COMPONENT)
const MAX_CODE_CHARS = 100000

const DICT = {
  en: {
    source: 'Source',
    preview: 'Preview',
    streaming: 'streaming',
    renderFailed: 'This OpenUI program could not be rendered.',
    issues: count => `${count} problem${count === 1 ? '' : 's'}`,
  },
  zh: {
    source: '源码',
    preview: '预览',
    streaming: '生成中',
    renderFailed: '这个 OpenUI 程序无法渲染。',
    issues: count => `${count} 个问题`,
  },
}

const UI = {
  wrap: {
    border: '1px solid var(--dsw-alias-border-l1)',
    borderRadius: '10px',
    background: 'var(--dsw-alias-bg-base)',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    minWidth: 0,
  },
  head: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' },
  chip: {
    border: '1px solid var(--dsw-alias-border-l1)',
    borderRadius: '999px',
    padding: '0 7px',
    lineHeight: '16px',
    fontSize: '10.5px',
    letterSpacing: '0.03em',
    textTransform: 'uppercase',
  },
  spacer: { flex: '1 1 auto' },
  button: {
    appearance: 'none',
    background: 'transparent',
    border: '1px solid var(--dsw-alias-border-l1)',
    borderRadius: '6px',
    color: 'var(--dsw-alias-label-secondary)',
    fontSize: '11px',
    padding: '1px 7px',
    cursor: 'pointer',
  },
  issue: { fontSize: '11.5px', color: 'var(--dsw-alias-state-warn-primary)', wordBreak: 'break-word' },
  body: { minWidth: 0 },
}

function localeId(ctx) {
  try {
    const snapshot = ctx.locale?.getSnapshot?.()
    const id = snapshot?.language ?? snapshot?.locale ?? snapshot?.id
    if (typeof id === 'string' && id !== '') return id
  } catch {}
  try {
    return navigator.language || 'en'
  } catch {
    return 'en'
  }
}

function labels(ctx) {
  const id = localeId(ctx).toLowerCase()
  return id.startsWith('zh') ? DICT.zh : DICT.en
}

function parseProgram(code) {
  if (typeof code !== 'string' || code.trim() === '' || code.length > MAX_CODE_CHARS) {
    return { result: null, failure: null }
  }
  try {
    return { result: parser.parse(code), failure: null }
  } catch (error) {
    return { result: null, failure: String(error?.message ?? error) }
  }
}

function countNodes(node, budget = 500) {
  if (!node || typeof node !== 'object' || budget <= 0) return 0
  if (Array.isArray(node)) return node.reduce((total, child) => total + countNodes(child, budget - total), 0)
  if (node.type !== 'element') return 0
  let total = 1
  for (const value of Object.values(node.props ?? {})) {
    if (budget - total <= 0) break
    total += countNodes(value, budget - total)
  }
  return total
}

/** One fence layer; created per registration context so it can read the locale. */
function createFenceLayer(ctx) {
  return function OpenUIFence(props) {
    const code = typeof props.code === 'string' ? props.code : ''
    const streaming = props.streaming === true
    const [showSource, setShowSource] = useState(false)
    const copy = labels(ctx)
    const parsed = useMemo(() => parseProgram(code), [code])

    const root = parsed.result?.root ?? null
    const issues = (parsed.result?.meta.errors ?? []).filter(issue => issue.severity !== 'warning')
    const problem = parsed.failure ?? (issues.length > 0 ? issues.map(issue => issue.message).join('; ') : null)
    const source = props.children

    if (!root && !problem) return source

    return (
      <div style={UI.wrap}>
        <div style={UI.head}>
          <span style={UI.chip}>OpenUI</span>
          {root && <span>{`${countNodes(root)} nodes`}</span>}
          {streaming && <span>{copy.streaming}</span>}
          <span style={UI.spacer} />
          <button type="button" style={UI.button} onClick={() => setShowSource(value => !value)}>
            {showSource ? copy.preview : copy.source}
          </button>
        </div>
        <div style={UI.body}>
          {showSource || !root ? (
            source
          ) : (
            <RenderBoundary fallback={<div style={UI.issue}>{copy.renderFailed}</div>}>
              <ProgramView result={parsed.result} labels={copy} />
            </RenderBoundary>
          )}
        </div>
        {problem && (
          <div style={UI.issue}>
            {parsed.failure ? `${copy.issues(1)}: ${parsed.failure}` : `${copy.issues(issues.length)}: ${issues.slice(0, 3).map(issue => issue.message).join('; ')}`}
          </div>
        )}
      </div>
    )
  }
}

export const name = '@local/dsh-openui'
export const inject = ['slots']

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - client plugin context.
 */
export function apply(ctx) {
  try {
    if (typeof ctx.locale?.register === 'function') {
      ctx.effect(() => ctx.locale.register('openui-genui', 'en', DICT.en), 'openui: locale en')
      ctx.effect(() => ctx.locale.register('openui-genui', 'zh', DICT.zh), 'openui: locale zh')
    }
  } catch {
    // A locale mismatch must never take the fence layer down.
  }

  const FenceLayer = createFenceLayer(ctx)
  ctx.effect(
    () => ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register(
      { name: 'conversation.chat.markdown.fence', id: 'openui-genui', key: FENCE_LANGUAGE, order: 20 },
      FenceLayer,
    )),
    'openui: markdown fence layer',
  )
}
