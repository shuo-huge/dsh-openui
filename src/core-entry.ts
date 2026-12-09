/**
 * Build entry for the Host half: the OpenUI Lang parser published from the
 * OpenUI project (`@openuidev/lang-core`), bundled by esbuild so the installed
 * plugin carries no runtime dependency on this package.
 *
 * Telemetry inside lang-core is opt-in (`OPENUI_RUNTIME_TELEMETRY_ENABLED=1`)
 * and never sends from a browser; the plugin enables nothing.
 */
export { createParser, parse } from '@openuidev/lang-core'
export type { ElementNode, ParseResult, ValidationError, LibraryJSONSchema } from '@openuidev/lang-core'
