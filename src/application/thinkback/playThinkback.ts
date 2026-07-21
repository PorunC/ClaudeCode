import {
  getThinkbackPluginId,
  selectThinkbackInstallation,
  type ThinkbackInstallation,
} from '../../domain/thinkback/thinkbackInstallation.js'

export type ThinkbackInstalledPluginSnapshot = Readonly<{
  plugins: Readonly<
    Record<string, readonly ThinkbackInstallation[] | undefined>
  >
}>

export type ThinkbackPlayResult =
  | Readonly<{ kind: 'not-installed' }>
  | Readonly<{ kind: 'path-missing' }>
  | Readonly<{ kind: 'played'; message: string }>

export type PlayThinkbackUseCase = () => Promise<ThinkbackPlayResult>

export type PlayThinkbackDependencies = Readonly<{
  loadInstalledPlugins(): ThinkbackInstalledPluginSnapshot
  isInternalUser(): boolean
  marketplaces: Readonly<{
    internal: string
    official: string
  }>
  resolveSkillDirectory(installPath: string): string
  playAnimation(skillDirectory: string): Promise<Readonly<{ message: string }>>
}>

/** Locate the installed thinkback skill and coordinate animation playback. */
export function createPlayThinkbackUseCase(
  dependencies: PlayThinkbackDependencies,
): PlayThinkbackUseCase {
  return async () => {
    const installedPlugins = dependencies.loadInstalledPlugins()
    const pluginId = getThinkbackPluginId(
      dependencies.isInternalUser(),
      dependencies.marketplaces,
    )
    const installation = selectThinkbackInstallation(
      installedPlugins.plugins[pluginId],
    )
    if (installation.kind !== 'installed') return installation

    const skillDirectory = dependencies.resolveSkillDirectory(
      installation.installPath,
    )
    const result = await dependencies.playAnimation(skillDirectory)
    return { kind: 'played', message: result.message }
  }
}
