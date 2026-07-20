import { openKeybindingsConfigurationUseCase } from '../../bootstrap/keybindingsCommand.js'
import { runKeybindingsCommand } from '../../presentation/commands/keybindings.js'

/** Compatibility composition point for the lazy-loaded keybindings command. */
export async function call(): Promise<{ type: 'text'; value: string }> {
  return runKeybindingsCommand(openKeybindingsConfigurationUseCase)
}
