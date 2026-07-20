import { describe, expect, test } from 'bun:test'
import type { ReloadPluginsSummary } from '../../application/plugins/reloadPlugins.js'
import {
  formatReloadPluginsResult,
  runReloadPluginsCommand,
} from './reloadPlugins.js'

const summary: ReloadPluginsSummary = {
  enabled_count: 1,
  disabled_count: 9,
  command_count: 2,
  agent_count: 1,
  hook_count: 0,
  mcp_count: 1,
  lsp_count: 2,
  error_count: 0,
}

describe('reload plugins command presentation', () => {
  test('preserves count selection, ordering, and singular/plural output', () => {
    expect(formatReloadPluginsResult(summary)).toEqual({
      type: 'text',
      value:
        'Reloaded: 1 plugin · 2 skills · 1 agent · 0 hooks · 1 plugin MCP server · 2 plugin LSP servers',
    })
  })

  test('appends the established error guidance only for positive counts', () => {
    expect(
      formatReloadPluginsResult({ ...summary, error_count: 1 }).value,
    ).toEndWith('\n1 error during load. Run /doctor for details.')
    expect(
      formatReloadPluginsResult({ ...summary, error_count: 3 }).value,
    ).toEndWith('\n3 errors during load. Run /doctor for details.')
    expect(formatReloadPluginsResult(summary).value).not.toContain('/doctor')
  })

  test('passes the command state updater to the injected use case', async () => {
    const events: unknown[] = []
    const setAppState = (() => {}) as never

    expect(
      await runReloadPluginsCommand(
        async setState => {
          events.push(setState)
          return summary
        },
        setAppState,
      ),
    ).toEqual(formatReloadPluginsResult(summary))
    expect(events).toEqual([setAppState])
  })
})
