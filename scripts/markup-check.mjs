/**
 * Real-React markup check (development only): loads `client.js` through a
 * `__ModuleLoader__` factory backed by the installed react/react-dom, renders
 * the registered fence layer to static markup, and prints it.
 *
 *   npm i --no-save react@19 react-dom@19
 *   node scripts/markup-check.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const require = createRequire(import.meta.url)

let loaded = null
globalThis.window = { __ModuleLoader__: { load: ({ id, factory }) => { loaded = { id, exports: factory(require) } } } }

new Function('window', readFileSync(path.join(root, 'client.js'), 'utf8'))(globalThis.window)

const registrations = []
const ctx = {
  effect: factory => { const dispose = factory(); return typeof dispose === 'function' ? dispose : () => {} },
  locale: { getSnapshot: () => ({ language: 'zh' }), register: () => () => {} },
  slots: {
    inject: (_owner, callback) => { callback(); return () => {} },
    register: (options, component) => { registrations.push({ options, component }); return () => {} },
  },
}
loaded.exports.apply(ctx)

const { component: FenceLayer, options } = registrations.find(entry => entry.options.key === 'openui')

const program = [
  'root = Root([',
  '  Heading("每周指标", 2),',
  '  Row([',
  '    Stat("活跃用户", 1240, "+8%"),',
  '    Stat("营收", "$18.4k", "+12%"),',
  '    Badge("运行中", "success"),',
  '  ]),',
  '  Progress("迁移进度", 72),',
  '  BarChart("每日注册", [{ "label": "周一", "value": 12 }, { "label": "周二", "value": 19 }, { "label": "周三", "value": 7 }]),',
  '  Table(["套餐", "用户", "增长"], [["免费", 980, "+3%"], ["专业", 260, "+11%"]], "按套餐统计"),',
  '  Callout("下一步", "周四上线定价变更，并观察一周转化。", "warn"),',
  '  Divider(),',
  '  Bullets(["回滚脚本已就绪", "监控看板已加告警"], "发布清单"),',
  '  Code("npm run build", "sh"),',
  '])',
].join('\n')

const html = renderToStaticMarkup(
  require('react').createElement(FenceLayer, { code: program, streaming: false, children: null }),
)
console.log(html.slice(0, 2000))
console.log(`\nmarkup length: ${html.length}`)
