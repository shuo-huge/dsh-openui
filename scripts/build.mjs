/**
 * Build the installable DSH bundle.
 *
 *  1. `lib/core.mjs` — the OpenUI Lang parser (`@openuidev/lang-core`), bundled
 *     for Node. The Host half imports it, so the installed plugin resolves
 *     nothing at runtime.
 *  2. `client.js` — the Web half: the same parser plus the renderer, bundled as a
 *     single CommonJS body wrapped in the `window.__ModuleLoader__.load` factory
 *     the Harness page expects. React stays external (`require('react')`).
 *
 * Both artifacts are committed, so installing the plugin never runs this build.
 */
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

const shared = {
  bundle: true,
  logLevel: 'warning',
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
}

await build({
  ...shared,
  entryPoints: [path.join(root, 'src/core-entry.ts')],
  outfile: path.join(root, 'lib/core.mjs'),
  format: 'esm',
  platform: 'node',
  target: 'node20',
})

await build({
  ...shared,
  entryPoints: [path.join(root, 'src/client.jsx')],
  outfile: path.join(root, 'lib/client-body.cjs'),
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  minify: true,
})

const body = await readFile(path.join(root, 'lib/client-body.cjs'), 'utf8')
const client = [
  `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{`,
  'var module={exports:{}};var exports=module.exports;',
  body,
  'return module.exports}});',
  '',
].join('\n')
await writeFile(path.join(root, 'client.js'), client)

const sizes = {
  'lib/core.mjs': (await readFile(path.join(root, 'lib/core.mjs'))).length,
  'client.js': client.length,
}
console.log('built', sizes)
