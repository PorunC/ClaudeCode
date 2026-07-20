import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type PermissionsCommandLoader = () => Promise<LocalJSXCommandModule>

let loadPermissionsCommand: PermissionsCommandLoader | undefined

/** Compose the lazy permissions UI without coupling the registry to it. */
export function configurePermissionsCommandLoader(
  loader: PermissionsCommandLoader,
): void {
  loadPermissionsCommand = loader
}

async function loadConfiguredPermissionsCommand(): Promise<
  LocalJSXCommandModule
> {
  if (!loadPermissionsCommand) {
    throw new Error('Permissions command runtime was not configured')
  }
  return loadPermissionsCommand()
}

const permissions = {
  type: 'local-jsx',
  name: 'permissions',
  aliases: ['allowed-tools'],
  description: 'Manage allow & deny tool permission rules',
  load: loadConfiguredPermissionsCommand,
} satisfies Command

export default permissions
