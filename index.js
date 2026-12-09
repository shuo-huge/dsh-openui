/**
 * Host half of the OpenUI generative-UI bundle.
 *
 * It contributes two things to DeepSeek Harness:
 *  - a system-prompt section that teaches the model the OpenUI Lang grammar and
 *    our component catalogue (generated from `shared/library.mjs`, the same
 *    document the renderer and the parser share), and
 *  - the `openui_check` tool, which runs the real lang-core parser over a program
 *    and returns structured validation errors so the model can self-correct.
 *
 * The rendering itself happens in `client.js` (Web half), which watches fenced
 * ```openui blocks in the Chat flow.
 */
import { createParser } from './lib/core.mjs'
import { FENCE_LANGUAGE, LIBRARY_SCHEMA, ROOT_COMPONENT, promptSection } from './shared/library.mjs'

/** Wire name of the validation tool. */
export const TOOL_NAME = 'openui_check'

/** Cordis plugin name; it also identifies the Loader row in cordis.patch.yml. */
export const name = 'openui-genui'

const MAX_PROGRAM_CHARS = 60000

/** Count the elements of a rendered tree (guards against pathological programs). */
function countNodes(node, budget = 4000) {
  if (node === null || typeof node !== 'object' || budget <= 0) return 0
  if (Array.isArray(node)) return node.reduce((total, child) => total + countNodes(child, budget - total), 0)
  if (node.type !== 'element') return 0
  let total = 1
  for (const value of Object.values(node.props ?? {})) {
    if (budget - total <= 0) break
    total += countNodes(value, budget - total)
  }
  return total
}

/** Render one validation result as the compact text the model reads back. */
function describe(validation) {
  const lines = []
  if (validation.ok) {
    lines.push(`OpenUI program is valid: ${validation.nodeCount} nodes, root \`${validation.rootComponent}\`.`)
  } else {
    lines.push(`OpenUI program is NOT valid (${validation.errors.length + (validation.parseError ? 1 : 0)} issue(s)):`)
    if (validation.parseError) lines.push(`- parse exception: ${validation.parseError}`)
    for (const issue of validation.errors) {
      lines.push(`- [${issue.code}] ${issue.statementId ? `${issue.statementId}: ` : ''}${issue.message}`)
    }
  }
  if (validation.unresolved.length > 0) {
    lines.push(`Unresolved references: ${validation.unresolved.join(', ')}`)
  }
  if (validation.incomplete) {
    lines.push('The program was treated as incomplete (unbalanced brackets or an unterminated string).')
  }
  if (validation.orphaned.length > 0) {
    lines.push(`Statements not reachable from root: ${validation.orphaned.join(', ')}`)
  }
  return lines.join('\n')
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - registrant context.
 */
export function apply(ctx) {
  const parser = createParser(LIBRARY_SCHEMA, ROOT_COMPONENT)

  /** Parse one program and project it onto the tool's output shape. */
  function validate(code) {
    const value = {
      ok: false,
      rootComponent: null,
      nodeCount: 0,
      errors: [],
      unresolved: [],
      orphaned: [],
      incomplete: false,
      parseError: null,
      summary: '',
    }
    if (typeof code !== 'string' || code.trim() === '') {
      value.parseError = 'the program is empty'
      value.summary = describe(value)
      return value
    }
    if (code.length > MAX_PROGRAM_CHARS) {
      value.parseError = `the program exceeds ${MAX_PROGRAM_CHARS} characters`
      value.summary = describe(value)
      return value
    }
    let result
    try {
      result = parser.parse(code)
    } catch (error) {
      value.parseError = String(error?.message ?? error)
      value.summary = describe(value)
      return value
    }
    value.errors = (result.meta.errors ?? []).map(issue => ({
      code: issue.code,
      component: issue.component,
      path: issue.path,
      message: issue.message,
      statementId: issue.statementId ?? null,
      severity: issue.severity ?? 'error',
    }))
    value.unresolved = result.meta.unresolved ?? []
    value.orphaned = result.meta.orphaned ?? []
    value.incomplete = result.meta.incomplete === true
    value.rootComponent = result.root?.typeName ?? null
    value.nodeCount = countNodes(result.root)
    value.ok = value.parseError === null
      && value.rootComponent !== null
      && value.errors.every(issue => issue.severity === 'warning')
    value.summary = describe(value)
    return value
  }

  const tools = ctx.get('tools')
  if (tools) {
    ctx.effect(
      () => tools.register({
        name: TOOL_NAME,
        description:
          `Validate an OpenUI Lang program for the current Chat client and read back its errors. `
          + `Call it after writing a \`${FENCE_LANGUAGE}\` code block when you are unsure it parses, `
          + `then emit the corrected block. The parser is the same one the renderer uses.`,
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            code: {
              type: 'string',
              description: 'The OpenUI Lang program, exactly as it appears inside the fenced block.',
            },
          },
          required: ['code'],
        },
        output: {
          schema: {
            type: 'object',
            properties: {
              ok: { type: 'boolean' },
              summary: { type: 'string' },
              rootComponent: { type: 'string' },
              nodeCount: { type: 'number' },
            },
            required: ['ok', 'summary'],
          },
          render: (_args, value) => [{ type: 'text', text: String(value?.summary ?? '') }],
        },
        isConcurrencySafe: () => true,
        presentCall: args => ({
          card: 'generic',
          title: 'Check OpenUI program',
          kind: 'other',
          rawInput: typeof args?.code === 'string' ? args.code : undefined,
        }),
        execute: args => validate(args?.code),
      }),
      'openui: validation tool',
    )
  }

  const systemPrompt = ctx.get('systemPrompt')
  if (systemPrompt) {
    ctx.effect(
      () => systemPrompt.section({
        name: 'openui-genui',
        order: 640,
        text: () => promptSection(),
      }),
      'openui: prompt section',
    )
  }
}
