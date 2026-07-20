import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ExportCommandLoader = () => Promise<LocalJSXCommandModule>

let loadExportCommand: ExportCommandLoader | undefined

/** Compose the lazy export UI without coupling the registry to it. */
export function configureExportCommandLoader(loader: ExportCommandLoader): void {
  loadExportCommand = loader
}

async function loadConfiguredExportCommand(): Promise<LocalJSXCommandModule> {
  if (!loadExportCommand) {
    throw new Error('Export command runtime was not configured')
  }
  return loadExportCommand()
}

const exportCommand = {
  type: 'local-jsx',
  name: 'export',
  description: 'Export the current conversation to a file or clipboard',
  argumentHint: '[filename]',
  load: loadConfiguredExportCommand,
} satisfies Command

export default exportCommand
