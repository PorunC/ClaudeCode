export type ThinkbackInstallation = Readonly<{
  installPath?: string
}>

export type ThinkbackInstallationSelection =
  | Readonly<{ kind: 'not-installed' }>
  | Readonly<{ kind: 'path-missing' }>
  | Readonly<{ kind: 'installed'; installPath: string }>

export function getThinkbackPluginId(
  isInternalUser: boolean,
  marketplaces: Readonly<{
    internal: string
    official: string
  }>,
): string {
  const marketplace = isInternalUser
    ? marketplaces.internal
    : marketplaces.official
  return `thinkback@${marketplace}`
}

/** Select the first restored installation entry using the historical rules. */
export function selectThinkbackInstallation(
  installations: readonly ThinkbackInstallation[] | undefined,
): ThinkbackInstallationSelection {
  if (!installations || installations.length === 0) {
    return { kind: 'not-installed' }
  }

  const installPath = installations[0]?.installPath
  return installPath
    ? { kind: 'installed', installPath }
    : { kind: 'path-missing' }
}
