import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type PermissionsCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityPermissionsCommandLoader: PermissionsCommandLoader = () =>
  import('./permissions.js')

let loadPermissionsCommand: PermissionsCommandLoader =
  compatibilityPermissionsCommandLoader

/** Compose the lazy permissions UI without coupling the registry to it. */
export function configurePermissionsCommandLoader(
  loader: PermissionsCommandLoader,
): void {
  loadPermissionsCommand = loader
}

const permissions = {
  type: 'local-jsx',
  name: 'permissions',
  aliases: ['allowed-tools'],
  description: 'Manage allow & deny tool permission rules',
  load: () => loadPermissionsCommand(),
} satisfies Command

export default permissions
