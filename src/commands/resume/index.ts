import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ResumeCommandLoader = () => Promise<LocalJSXCommandModule>

let loadResumeCommand: ResumeCommandLoader | undefined

/** Compose the lazy resume UI without coupling the registry to it. */
export function configureResumeCommandLoader(
  loader: ResumeCommandLoader,
): void {
  loadResumeCommand = loader
}

async function loadConfiguredResumeCommand(): Promise<LocalJSXCommandModule> {
  if (!loadResumeCommand) {
    throw new Error('Resume command runtime was not configured')
  }
  return loadResumeCommand()
}

const resume: Command = {
  type: 'local-jsx',
  name: 'resume',
  description: 'Resume a previous conversation',
  aliases: ['continue'],
  argumentHint: '[conversation id or search term]',
  load: loadConfiguredResumeCommand,
}

export default resume
