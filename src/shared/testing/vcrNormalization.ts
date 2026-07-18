export type VcrDehydrationContext = Readonly<{
  cwd: string
  configHome: string
  platform: string
  stringify(value: unknown): string
}>

export type VcrHydrationContext = Readonly<{
  cwd: string
  configHome: string
}>

/** Replace runtime-specific values so VCR fixtures are stable across runs. */
export function dehydrateVcrValue(
  value: unknown,
  context: VcrDehydrationContext,
): unknown {
  if (typeof value !== 'string') {
    return value
  }

  const { configHome, cwd } = context
  let dehydrated = value
    .replace(/num_files="\d+"/g, 'num_files="[NUM]"')
    .replace(/duration_ms="\d+"/g, 'duration_ms="[DURATION]"')
    .replace(/cost_usd="\d+"/g, 'cost_usd="[COST]"')
    // Do not normalize every slash: that would corrupt XML closing tags.
    .replaceAll(configHome, '[CONFIG_HOME]')
    .replaceAll(cwd, '[CWD]')
    .replace(/Available commands:.+/, 'Available commands: [COMMANDS]')

  if (context.platform === 'win32') {
    const cwdFwd = cwd.replaceAll('\\', '/')
    const configHomeFwd = configHome.replaceAll('\\', '/')
    const cwdJsonEscaped = context.stringify(cwd).slice(1, -1)
    const configHomeJsonEscaped = context.stringify(configHome).slice(1, -1)
    dehydrated = dehydrated
      .replaceAll(cwdJsonEscaped, '[CWD]')
      .replaceAll(configHomeJsonEscaped, '[CONFIG_HOME]')
      .replaceAll(cwdFwd, '[CWD]')
      .replaceAll(configHomeFwd, '[CONFIG_HOME]')
  }

  dehydrated = dehydrated
    .replace(/\[CWD\][^\s"'<>]*/g, match =>
      match.replaceAll('\\\\', '/').replaceAll('\\', '/'),
    )
    .replace(/\[CONFIG_HOME\][^\s"'<>]*/g, match =>
      match.replaceAll('\\\\', '/').replaceAll('\\', '/'),
    )

  if (dehydrated.includes('Files modified by user:')) {
    return 'Files modified by user: [FILES]'
  }
  return dehydrated
}

/** Restore runtime paths and representative metric values in cached fixtures. */
export function hydrateVcrValue(
  value: unknown,
  context: VcrHydrationContext,
): unknown {
  if (typeof value !== 'string') {
    return value
  }
  return value
    .replaceAll('[NUM]', '1')
    .replaceAll('[DURATION]', '100')
    .replaceAll('[CONFIG_HOME]', context.configHome)
    .replaceAll('[CWD]', context.cwd)
}
