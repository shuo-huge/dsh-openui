/**
 * Node-side self test for the Host half: parse the prompt examples and a few
 * broken programs with the same bundled parser the plugin ships.
 *
 *   node scripts/selftest.mjs
 */
import { createParser } from '../lib/core.mjs'
import { EXAMPLES, LIBRARY_SCHEMA, ROOT_COMPONENT } from '../shared/library.mjs'

const parser = createParser(LIBRARY_SCHEMA, ROOT_COMPONENT)

function shape(node, depth = 0) {
  if (!node || typeof node !== 'object') return String(node)
  if (Array.isArray(node)) return `[${node.map(child => shape(child, depth + 1)).join(', ')}]`
  if (node.type !== 'element') return JSON.stringify(node)
  const props = Object.entries(node.props ?? {})
    .map(([key, value]) => `${key}=${typeof value === 'object' ? shape(value, depth + 1) : JSON.stringify(value)}`)
    .join(' ')
  return `${node.typeName}(${props})`
}

let failures = 0
function check(label, program, expect) {
  const result = parser.parse(program)
  const ok = expect(result)
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`)
  console.log(`   root: ${result.root ? result.root.typeName : 'null'}`)
  if (!ok) {
    console.log(`   tree: ${result.root ? shape(result.root) : '-'}`)
    console.log(`   errors: ${JSON.stringify(result.meta.errors)}`)
  }
  return result
}

check('minimal example parses', EXAMPLES.minimal, result =>
  result.root?.typeName === 'Root'
  && result.root.props.children?.[0]?.typeName === 'Heading'
  && result.root.props.children[0].props.text === 'Deploy summary'
  && result.root.props.children[0].props.level === 2)

check('full example parses with nested containers', EXAMPLES.full, result => {
  const children = result.root?.props.children ?? []
  const names = children.map(child => child?.typeName)
  return JSON.stringify(names) === JSON.stringify(['Heading', 'Row', 'Divider', 'BarChart', 'Table', 'Callout'])
    && children[1].props.children?.[0]?.props.value === 1240
    && children[3].props.data?.[0]?.label === 'Mon'
    && children[4].props.rows?.[1]?.[1] === 260
})

check('statement references resolve', 'root = Root([head, body])\nhead = Heading("A", 3)\nbody = Text("b")', result =>
  result.root?.props.children?.[0]?.props.text === 'A'
  && result.root.props.children[1].props.text === 'b'
  && result.meta.unresolved.length === 0)

check('unknown component is reported', 'root = Root([Ghost("x")])', result =>
  result.meta.errors.some(error => error.code === 'unknown-component'))

check('streaming truncation still yields a tree', 'root = Root([Heading("Half", 2), Text("unfinished', result =>
  result.root?.typeName === 'Root'
  && result.meta.incomplete === true)

check('empty program has no root', '', result => result.root === null)

console.log(failures === 0 ? '\nall checks passed' : `\n${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
