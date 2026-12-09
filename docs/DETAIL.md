# OpenUI generative UI

This plugin turns the OpenUI framework in this repository into a DeepSeek Harness bundle. It adds two halves:

- **Web half** — a Chat layer on the `openui` Markdown fence. When an assistant message contains a fenced `openui` block, the layer parses the program with the OpenUI project's own parser (`@openuidev/lang-core`) and renders it as native Harness UI instead of showing source code.
- **Host half** — a system-prompt section that documents the component catalogue, plus the `openui_check` tool, which runs the same parser and returns structured validation errors so the agent can correct a program before or after emitting it.

## Use

Ask for something that reads better as a small interface: a comparison, a metric summary, a plan, a dashboard, a chart.

> 把这周的关键指标做成一张卡片

The agent then answers with a `openui` block:

```
root = Root([
  Heading("Weekly report", 2),
  Row([
    Stat("Active users", 1240, "+8%"),
    Stat("Revenue", "$18.4k", "+12%"),
  ]),
  Table(["Plan", "Users"], [["Free", 980], ["Pro", 260]], "Users by plan"),
])
```

The block renders as a card with a metric row and a table. Each rendered block carries an **OpenUI** header with a node count and a **Source** toggle that reveals the original program and switches back to **Preview**.

While the assistant is still streaming, the layer re-parses each delta: a partial tree renders dimmed and completes as the program arrives.

## Components

| Signature | Purpose |
| --- | --- |
| `Root(children)` | Entry container; the statement named `root` must call it |
| `Card(title?, children)` | Titled surface that groups nodes |
| `Row(children)` | Horizontal group that wraps |
| `Heading(text, level?)` | Heading, level 1–3 |
| `Text(text)` | Paragraph |
| `Badge(text, tone?)` | Pill label; tone `info`, `success`, `warn`, `danger` |
| `Stat(label, value, delta?)` | One metric |
| `Table(columns, rows, caption?)` | Table with header row |
| `Bullets(items, title?)` | Item list |
| `Progress(label, value)` | 0–100 bar |
| `Callout(title, text, tone?)` | Highlighted note |
| `Divider()` | Rule |
| `BarChart(title, data)` | Bar chart, `data` is `[{ "label": ..., "value": ... }]` |
| `Code(text, lang?)` | Monospace block |

Arguments are positional, in the order shown. Nothing is a required argument, so a half-streamed program still renders.

## Limitations

- Rendering only covers fenced `openui` blocks in the Chat flow. Ordinary prose, other fence languages and file previews are untouched.
- The component set is closed: an unknown component renders as an `unsupported:` chip instead of failing the block.
- Interactions are not wired yet. OpenUI actions (`continue_conversation`, `open_url`) and `Query` / `Mutation` bindings are not executed, because a rendered block is a view of a session event and cannot call tools; `$state` values simply render their declared default.
- A program is capped at 100,000 characters in the Web half and 60,000 in `openui_check`; larger input falls back to the plain code block.
- The layer inherits Harness theme tokens and light/dark switching; no plugin stylesheet is injected.

## Uninstall

Disable or remove the OpenUI bundle in **Plugins**. Disabling restores plain code blocks for `openui` fences; the prompt section and the `openui_check` tool disappear with it.
