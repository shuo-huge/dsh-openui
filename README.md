# dsh-openui — OpenUI generative UI for DeepSeek Harness

A DeepSeek Harness (DSH) bundle that renders [OpenUI Lang](https://github.com/thesysdev/openui)
programs as native chat UI. A fenced `openui` block in an assistant message is parsed by
`@openuidev/lang-core` — the OpenUI project's own parser — and drawn with Harness theme
tokens instead of being shown as source.

The agent is taught the grammar through a system-prompt section, and can validate a
program with the `openui_check` tool.

- Details, components and limitations: [docs/DETAIL.md](docs/DETAIL.md)
- Grammar, component catalogue and prompt text: [shared/library.mjs](shared/library.mjs)

## Use

Ask for something that reads better as an interface — a comparison, a metric summary, a
plan, a dashboard, a chart. The agent answers with an `openui` block:

````
root = Root([
  Heading("Weekly report", 2),
  Row([
    Stat("Active users", 1240, "+8%"),
    Stat("Revenue", "$18.4k", "+12%"),
  ]),
  Table(["Plan", "Users"], [["Free", 980], ["Pro", 260]], "Users by plan"),
])
````

That block renders as a card with a metric row and a table. Every rendered block carries an
**OpenUI** header with a node count and a **Source** toggle. While the message is still
streaming, the layer re-parses each delta and the tree completes as the program arrives.

## Layout

```
index.js            Host half: prompt section + openui_check tool
client.js           Built Web half (committed; produced by scripts/build.mjs)
lib/core.mjs        Built parser for Node (committed)
shared/library.mjs  Components, LibraryJSONSchema, prompt text, examples
src/client.jsx      Fence layer registration
src/render.jsx      ElementNode -> themed React UI
src/core-entry.ts   Build entry for lib/core.mjs
scripts/build.mjs   esbuild build
scripts/selftest.mjs     Node-side parser checks
scripts/render-check.mjs Headless load of client.js through a ModuleLoader stub
scripts/markup-check.mjs Real React static markup (dev only)
```

## Build and test

```
npm install
npm run build
npm test
```

`client.js` and `lib/core.mjs` are committed, so installing the bundle never runs a build.
Rebuild after changing `src/`, `shared/` or bumping the parser. Telemetry inside lang-core
is opt-in and never sends from a browser; this bundle enables nothing.

## Install

The package declares `dsh.bundle` in `package.json` and inserts one Loader row from
`cordis.patch.yml`. Install the directory through **Plugins → Add plugin** in DeepSeek
Harness, or:

```
dsh plugin add https://github.com/shuo-huge/dsh-openui
```

Then open a new session: the Host row (prompt section, `openui_check`) activates
immediately and the Web half is served to the page.

## Limitations

Interactions are not wired: OpenUI actions (`continue_conversation`, `open_url`) and
`Query` / `Mutation` bindings are not executed, so `$state` values render their declared
defaults. `docs/DETAIL.md` lists the full set.
