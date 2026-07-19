import { env } from '../../utils/env.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { logError } from '../../utils/log.js'

type CommandResult = {
  stdout: string
  code: number
}

export type AppleTerminalBellDependencies = {
  getTerminal(): string | null
  execute(file: string, args: string[]): Promise<CommandResult>
  parsePlist(source: string): Promise<Record<string, unknown>>
  reportError(error: unknown): void
}

/** Inspect the active Apple Terminal profile without exposing process I/O. */
export async function checkAppleTerminalBellDisabled(
  dependencies: AppleTerminalBellDependencies,
): Promise<boolean> {
  try {
    if (dependencies.getTerminal() !== 'Apple_Terminal') {
      return false
    }

    const osascriptResult = await dependencies.execute('osascript', [
      '-e',
      'tell application "Terminal" to name of current settings of front window',
    ])
    const currentProfile = osascriptResult.stdout.trim()

    if (!currentProfile) {
      return false
    }

    const defaultsOutput = await dependencies.execute('defaults', [
      'export',
      'com.apple.Terminal',
      '-',
    ])

    if (defaultsOutput.code !== 0) {
      return false
    }

    const parsed = await dependencies.parsePlist(defaultsOutput.stdout)
    const windowSettings = parsed?.['Window Settings'] as
      | Record<string, unknown>
      | undefined
    const profileSettings = windowSettings?.[currentProfile] as
      | Record<string, unknown>
      | undefined

    if (!profileSettings) {
      return false
    }

    return profileSettings.Bell === false
  } catch (error) {
    dependencies.reportError(error)
    return false
  }
}

const dependencies: AppleTerminalBellDependencies = {
  getTerminal: () => env.terminal,
  execute: (file, args) => execFileNoThrow(file, args),
  async parsePlist(source) {
    // Keep the ~280KB plist dependency lazy for the rare Apple auto path.
    const plist = await import('plist')
    return plist.parse(source) as Record<string, unknown>
  },
  reportError: logError,
}

export function isAppleTerminalBellDisabled(): Promise<boolean> {
  return checkAppleTerminalBellDisabled(dependencies)
}
