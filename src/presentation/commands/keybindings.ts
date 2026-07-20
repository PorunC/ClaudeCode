import type {
  OpenKeybindingsConfigurationResult,
  OpenKeybindingsConfigurationUseCase,
} from '../../application/keybindings/openKeybindingsConfiguration.js'

export type KeybindingsCommandOutput = { type: 'text'; value: string }

/** Invoke `/keybindings` and preserve its established text output. */
export async function runKeybindingsCommand(
  openConfiguration: OpenKeybindingsConfigurationUseCase,
): Promise<KeybindingsCommandOutput> {
  return formatKeybindingsCommandResult(await openConfiguration())
}

export function formatKeybindingsCommandResult(
  result: OpenKeybindingsConfigurationResult,
): KeybindingsCommandOutput {
  if (result.kind === 'disabled') {
    return {
      type: 'text',
      value:
        'Keybinding customization is not enabled. This feature is currently in preview.',
    }
  }

  const fileAction =
    result.creation === 'already-exists' ? 'Opened' : 'Created'
  if (result.editorError) {
    return {
      type: 'text',
      value: `${fileAction} ${result.configurationPath}. Could not open in editor: ${result.editorError}`,
    }
  }

  return {
    type: 'text',
    value:
      result.creation === 'already-exists'
        ? `Opened ${result.configurationPath} in your editor.`
        : `Created ${result.configurationPath} with template. Opened in your editor.`,
  }
}
