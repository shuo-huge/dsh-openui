/**
 * The single source of truth shared by both halves of the DSH plugin:
 * the component catalogue (OpenUI Lang grammar for the model) and the
 * `LibraryJSONSchema` document the lang-core parser compiles into a ParamMap.
 *
 * Host half: imports `promptSection()` for the system prompt and `LIBRARY_SCHEMA`
 * for validation. Client half: imports `LIBRARY_SCHEMA` only (esbuild inlines it).
 */

export const ROOT_COMPONENT = 'Root'

/**
 * One entry per component.
 * - `name` must be unique and is the typeName the renderer dispatches on.
 * - `params` order is the positional argument order in OpenUI Lang.
 * - `doc` is shown to the model in the system prompt.
 */
export const COMPONENTS = [
  {
    name: 'Root',
    doc: 'Program entry. Vertically stacked container; every program starts with `root = Root([...])`.',
    params: [{ name: 'children', type: 'array', doc: 'child nodes' }],
  },
  {
    name: 'Card',
    doc: 'Titled surface that groups related nodes.',
    params: [
      { name: 'title', type: 'string', doc: 'card title, optional' },
      { name: 'children', type: 'array', doc: 'child nodes' },
    ],
  },
  {
    name: 'Row',
    doc: 'Horizontal group; children sit side by side and wrap when narrow.',
    params: [{ name: 'children', type: 'array', doc: 'child nodes' }],
  },
  {
    name: 'Heading',
    doc: 'Section heading.',
    params: [
      { name: 'text', type: 'string', doc: 'heading text' },
      { name: 'level', doc: '1, 2 or 3; default 2' },
    ],
  },
  {
    name: 'Text',
    doc: 'A paragraph of body text.',
    params: [{ name: 'text', type: 'string', doc: 'paragraph text' }],
  },
  {
    name: 'Badge',
    doc: 'Small pill label for a status or tag.',
    params: [
      { name: 'text', type: 'string', doc: 'label text' },
      { name: 'tone', type: 'string', doc: 'info | success | warn | danger; default info' },
    ],
  },
  {
    name: 'Stat',
    doc: 'A single metric: label above, large value below, optional delta.',
    params: [
      { name: 'label', type: 'string', doc: 'metric name' },
      { name: 'value', doc: 'metric value, string or number' },
      { name: 'delta', type: 'string', doc: 'change hint such as "+12%", optional' },
    ],
  },
  {
    name: 'Table',
    doc: 'Data table with a header row.',
    params: [
      { name: 'columns', type: 'array', doc: 'header cells, string[]' },
      { name: 'rows', type: 'array', doc: 'body rows, array of cell arrays' },
      { name: 'caption', type: 'string', doc: 'caption, optional' },
    ],
  },
  {
    name: 'Bullets',
    doc: 'Item list.',
    params: [
      { name: 'items', type: 'array', doc: 'item texts, string[]' },
      { name: 'title', type: 'string', doc: 'list title, optional' },
    ],
  },
  {
    name: 'Progress',
    doc: 'Horizontal progress bar for one 0-100 measure.',
    params: [
      { name: 'label', type: 'string', doc: 'bar label' },
      { name: 'value', doc: 'number, 0 to 100' },
    ],
  },
  {
    name: 'Callout',
    doc: 'Highlighted note for a caveat, decision or next step.',
    params: [
      { name: 'title', type: 'string', doc: 'callout title' },
      { name: 'text', type: 'string', doc: 'callout body' },
      { name: 'tone', type: 'string', doc: 'info | success | warn | danger; default info' },
    ],
  },
  {
    name: 'Divider',
    doc: 'Horizontal rule between sections.',
    params: [],
  },
  {
    name: 'BarChart',
    doc: 'Vertical bar chart for a small series.',
    params: [
      { name: 'title', type: 'string', doc: 'chart title, optional' },
      { name: 'data', type: 'array', doc: 'series as [{ "label": string, "value": number }]' },
    ],
  },
  {
    name: 'Code',
    doc: 'Monospace block, for short snippets only.',
    params: [
      { name: 'text', type: 'string', doc: 'code text' },
      { name: 'lang', type: 'string', doc: 'language label, optional' },
    ],
  },
]

/**
 * Build the `LibraryJSONSchema` document lang-core's `compileSchema` consumes.
 * Property order is the positional argument order, so it mirrors `params`.
 * Nothing is marked required: a streamed program must render while incomplete,
 * and the renderer already tolerates missing props.
 */
export function buildLibrarySchema(components = COMPONENTS) {
  /** @type {Record<string, unknown>} */
  const properties = {}
  /** @type {Record<string, unknown>} */
  const defs = {}
  for (const component of components) {
    properties[component.name] = {}
    const props = {}
    for (const param of component.params) {
      props[param.name] = param.type === 'array' ? { type: 'array' } : {}
    }
    defs[component.name] = { properties: props, required: [] }
  }
  return { properties, $defs: defs }
}

export const LIBRARY_SCHEMA = buildLibrarySchema()

/** Two programs used in the prompt: a minimal one and a realistic one. */
export const EXAMPLES = {
  minimal: [
    'root = Root([',
    '  Heading("Deploy summary", 2),',
    '  Text("Three services shipped; one migration is still pending."),',
    '])',
  ].join('\n'),
  full: [
    'root = Root([',
    '  Heading("Weekly report", 2),',
    '  Row([',
    '    Stat("Active users", 1240, "+8%"),',
    '    Stat("Revenue", "$18.4k", "+12%"),',
    '  ]),',
    '  Divider(),',
    '  BarChart("Signups per day", [',
    '    { "label": "Mon", "value": 12 },',
    '    { "label": "Tue", "value": 19 },',
    '    { "label": "Wed", "value": 7 },',
    '  ]),',
    '  Table(["Plan", "Users"], [["Free", 980], ["Pro", 260]], "Users by plan"),',
    '  Callout("Next step", "Roll out the pricing change on Thursday.", "warn"),',
    '])',
  ].join('\n'),
}

/** The fence language the Chat client renders and the model should emit. */
export const FENCE_LANGUAGE = 'openui'

function signature(component) {
  const args = component.params.map(param => (param.type === 'array' ? `${param.name}: array` : param.name))
  return `${component.name}(${args.join(', ')})`
}

/**
 * The prompt text injected by the host half. It documents the grammar, the
 * component catalogue and the failure modes the model must avoid.
 */
export function promptSection() {
  const catalogue = COMPONENTS.map(
    component => `- ${signature(component)} — ${component.doc} (${component.params.map(p => p.name).join(', ') || 'no arguments'})`,
  ).join('\n')
  return [
    '## Generative UI with OpenUI Lang',
    '',
    `When a structured visual answer communicates better than prose (comparison, metrics, table, plan, dashboard, chart), answer with a fenced code block whose language is \`${FENCE_LANGUAGE}\`. The DeepSeek Harness Chat window renders that block as real UI. Use ordinary prose for everything else, and keep the program small: 1 to 12 nodes.`,
    '',
    'Grammar:',
    '- One statement per line: `name = Component(positional arguments)`.',
    '- The entry statement is the one named `root`, and it must call `Root(...)`.',
    '- Arguments are positional, in the order shown below; trailing optional arguments may be omitted.',
    '- Literals: "double-quoted strings", numbers, true/false, arrays `[...]` and objects `{ "key": value }`.',
    '- A bare name reuses an earlier statement: `head = Heading("A", 3)` then `Root([head])`.',
    '- Containers take child nodes as an array: `Card("Title", [Text("body")])`.',
    '- Do not write markdown, comments, HTML or prose inside the block.',
    '',
    'Components:',
    catalogue,
    '',
    'Minimal program:',
    '```' + FENCE_LANGUAGE,
    EXAMPLES.minimal,
    '```',
    '',
    'Richer program:',
    '```' + FENCE_LANGUAGE,
    EXAMPLES.full,
    '```',
    '',
    'If a program fails to render, call the `openui_check` tool with the same program to read the validation errors, fix them and emit the corrected block.',
  ].join('\n')
}
