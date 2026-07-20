import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ResumeCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityResumeCommandLoader: ResumeCommandLoader = () =>
  import('./resume.js')

let loadResumeCommand: ResumeCommandLoader = compatibilityResumeCommandLoader

/** Compose the lazy resume UI without coupling the registry to it. */
export function configureResumeCommandLoader(
  loader: ResumeCommandLoader,
): void {
  loadResumeCommand = loader
}

const resume: Command = {
  type: 'local-jsx',
  name: 'resume',
  description: 'Resume a previous conversation',
  aliases: ['continue'],
  argumentHint: '[conversation id or search term]',
  load: () => loadResumeCommand(),
}

export default resume
