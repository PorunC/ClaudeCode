import type {
  ReloadPluginsSummary,
  ReloadPluginsUseCase,
} from '../../application/plugins/reloadPlugins.js'
import type { LocalJSXCommandContext } from '../../types/command.js'

export type ReloadPluginsCommandOutput = {
  type: 'text'
  value: string
}

type SetAppState = LocalJSXCommandContext['setAppState']

function countLabel(count: number, noun: string): string {
  return `${count} ${count === 1 ? noun : noun + 's'}`
}

export function formatReloadPluginsResult(
  result: ReloadPluginsSummary,
): ReloadPluginsCommandOutput {
  const parts = [
    countLabel(result.enabled_count, 'plugin'),
    countLabel(result.command_count, 'skill'),
    countLabel(result.agent_count, 'agent'),
    countLabel(result.hook_count, 'hook'),
    // Disambiguate plugin-provided servers from user and built-in servers.
    countLabel(result.mcp_count, 'plugin MCP server'),
    countLabel(result.lsp_count, 'plugin LSP server'),
  ]
  let value = `Reloaded: ${parts.join(' · ')}`
  if (result.error_count > 0) {
    value += `\n${countLabel(result.error_count, 'error')} during load. Run /doctor for details.`
  }
  return { type: 'text', value }
}

/** Invoke `/reload-plugins` and preserve its established text output. */
export async function runReloadPluginsCommand(
  reloadPlugins: ReloadPluginsUseCase<SetAppState>,
  setAppState: SetAppState,
): Promise<ReloadPluginsCommandOutput> {
  return formatReloadPluginsResult(await reloadPlugins(setAppState))
}
