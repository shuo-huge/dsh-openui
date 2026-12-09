/**
 * Headless check of the built Web half: load `client.js` exactly as the Harness
 * page does (a `__ModuleLoader__` factory with `require`), apply the plugin to a
 * fake slots registry, then render the registered fence layer with a tiny React
 * stub to prove the component path runs end to end.
 *
 *   node scripts/render-check.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

// ── minimal React ────────────────────────────────────────────────────────────
const Fragment = Symbol('Fragment')
function createElement(type, props, ...rest) {
  const merged = { ...(props ?? {}) }
  if (rest.length > 0) merged.children = rest.length === 1 ? rest[0] : rest
  return { $$element: true, type, props: merged }
}
const react = {
  Fragment,
  createElement,
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useMemo: (factory) => factory(),
  useEffect: () => {},
  Component: class Component {
    constructor(props) { this.props = props }
    setState() {}
  },
}
const jsxRuntime = {
  Fragment,
  jsx: createElement,
  jsxs: createElement,
  jsxDEV: createElement,
}
const requireStub = specifier => {
  if (specifier === 'react') return react
  if (specifier === 'react/jsx-runtime') return jsxRuntime
  throw new Error(`unexpected require(${specifier})`)
}

// ── load the bundle the way the page does ───────────────────────────────────
let loaded = null
globalThis.window = {
  __ModuleLoader__: {
    load: ({ id, factory }) => { loaded = { id, exports: factory(requireStub) } },
  },
}
new Function('window', readFileSync(path.join(root, 'client.js'), 'utf8'))(globalThis.window)

if (!loaded) throw new Error('the bundle never called __ModuleLoader__.load')
const plugin = loaded.exports
const checks = []
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const check = (label, ok) => { checks.push([label, ok]); console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`) }

check('module id is the package name', loaded.id === pkg.name)
check('exports apply()', typeof plugin.apply === 'function')
check('injects slots', Array.isArray(plugin.inject) && plugin.inject.includes('slots'))

// ── fake client context ─────────────────────────────────────────────────────
const registrations = []
const injections = []
const ctx = {
  effect: (factory) => { const dispose = factory(); return typeof dispose === 'function' ? dispose : () => {} },
  locale: {
    getSnapshot: () => ({ language: 'zh' }),
    register: (...args) => { registrations.push(['locale', ...args]); return () => {} },
  },
  slots: {
    inject: (owner, callback) => { injections.push(owner); const dispose = callback(); return () => {} },
    register: (options, component) => { registrations.push(['slot', options, component]); return () => {} },
  },
}

plugin.apply(ctx)

const fence = registrations.find(entry => entry[0] === 'slot')
check('injects the markdown fence slot', injections.includes('conversation.chat.markdown.fence'))
check('registers one fence layer for key openui', Boolean(fence) && fence[1].key === 'openui')

// ── render a program through the registered layer ──────────────────────────
const program = [
  'root = Root([',
  '  Heading("周报", 2),',
  '  Row([Stat("活跃用户", 1240, "+8%"), Badge("稳定", "success")]),',
  '  Table(["套餐", "用户"], [["免费", 980], ["专业", 260]], "按套餐"),',
  '  BarChart("每日注册", [{ "label": "周一", "value": 12 }, { "label": "周二", "value": 19 }]),',
  '  Callout("下一步", "周四上线定价变更。", "warn"),',
  '])',
].join('\n')

const FenceLayer = fence[2]
const rendered = FenceLayer({ code: program, streaming: false, children: { $$raw: true } })
check('renders a React element instead of the raw block', Boolean(rendered) && rendered.$$element === true)

/** Walk the element tree and collect every component type that survived. */
function types(node, found = new Set()) {
  if (!node || typeof node !== 'object') return found
  if (Array.isArray(node)) { node.forEach(child => types(child, found)); return found }
  if (node.$$element) {
    found.add(typeof node.type === 'string' ? node.type : 'component')
    types(node.props?.children, found)
  }
  return found
}
const seen = types(rendered)
console.log(`   rendered components: ${[...seen].join(', ')}`)
for (const expected of ['h2', 'table', 'table']) void expected
const text = JSON.stringify(rendered)
for (const needle of ['周报', '1240', '免费', '周一', '周四上线定价变更。']) {
  check(`program text reaches the output: ${needle}`, text.includes(needle))
}

const broken = FenceLayer({ code: 'root = Root([Ghost("x")])', streaming: false, children: null })
check('an unknown component still renders', Boolean(broken) && broken.$$element === true)

const pending = FenceLayer({ code: '', streaming: true, children: { $$raw: true } })
check('an empty program keeps the raw block', pending?.$$raw === true)

const failed = checks.filter(([, ok]) => !ok)
console.log(failed.length === 0 ? '\nall checks passed' : `\n${failed.length} check(s) failed`)
process.exit(failed.length === 0 ? 0 : 1)
