import chalk from 'chalk'
import type { MemoryFolderOption } from '../../application/memory/buildMemoryFolderOptions.js'

export const OPEN_MEMORY_FOLDER_PREFIX = '__open_folder__'

export type FormattedMemoryFolderOption = Readonly<{
  label: string
  value: string
  description: string
}>

export function formatMemoryFolderOption(
  option: MemoryFolderOption,
  formatAgentType: (agentType: string) => string = chalk.bold,
): FormattedMemoryFolderOption {
  switch (option.kind) {
    case 'auto-memory':
      return {
        label: 'Open auto-memory folder',
        value: `${OPEN_MEMORY_FOLDER_PREFIX}${option.path}`,
        description: '',
      }
    case 'team-memory':
      return {
        label: 'Open team memory folder',
        value: `${OPEN_MEMORY_FOLDER_PREFIX}${option.path}`,
        description: '',
      }
    case 'agent-memory':
      return {
        label: `Open ${formatAgentType(option.agentType)} agent memory`,
        value: `${OPEN_MEMORY_FOLDER_PREFIX}${option.path}`,
        description: `${option.scope} scope`,
      }
  }
}
