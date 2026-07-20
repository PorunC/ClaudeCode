import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ExportCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityExportCommandLoader: ExportCommandLoader = () =>
  import('./export.js')

let loadExportCommand: ExportCommandLoader = compatibilityExportCommandLoader

/** Compose the lazy export UI without coupling the registry to it. */
export function configureExportCommandLoader(loader: ExportCommandLoader): void {
  loadExportCommand = loader
}

const exportCommand = {
  type: 'local-jsx',
  name: 'export',
  description: 'Export the current conversation to a file or clipboard',
  argumentHint: '[filename]',
  load: () => loadExportCommand(),
} satisfies Command

export default exportCommand
