import type { TerminalSetupOutcome } from '../../application/terminalSetup/setupTerminal.js'
import {
  backupTerminalPreferences,
  checkAndRestoreTerminalBackup,
  getTerminalPlistPath,
  markTerminalSetupComplete,
} from '../../utils/appleTerminalBackup.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { logError } from '../../utils/log.js'

type ProcessResult = {
  stdout: string
  code: number
}

type RestoreResult =
  | { status: 'restored' | 'no_backup' }
  | { status: 'failed'; backupPath: string }

export type AppleTerminalSystem = Readonly<{
  backupPreferences(): Promise<string | null>
  restorePreferences(): Promise<RestoreResult>
  getPreferencesPath(): string
  markSetupComplete(): void
  runFile(file: string, args: string[]): Promise<ProcessResult>
  logError(error: unknown): void
}>

const productionSystem: AppleTerminalSystem = {
  backupPreferences: backupTerminalPreferences,
  restorePreferences: checkAndRestoreTerminalBackup,
  getPreferencesPath: getTerminalPlistPath,
  markSetupComplete: markTerminalSetupComplete,
  runFile: execFileNoThrow,
  logError,
}

export function createAppleTerminalConfigurator(
  system: AppleTerminalSystem = productionSystem,
): () => Promise<TerminalSetupOutcome> {
  async function setProfileBoolean(
    profileName: string,
    property: string,
    type: 'bool',
    value: boolean,
    failureMessage: string,
  ): Promise<boolean> {
    const plistPath = system.getPreferencesPath()
    const propertyPath = `'Window Settings':'${profileName}':${property}`
    const addResult = await system.runFile('/usr/libexec/PlistBuddy', [
      '-c',
      `Add :${propertyPath} ${type} ${value}`,
      plistPath,
    ])
    if (addResult.code === 0) return true

    const setResult = await system.runFile('/usr/libexec/PlistBuddy', [
      '-c',
      `Set :${propertyPath} ${value}`,
      plistPath,
    ])
    if (setResult.code === 0) return true

    system.logError(new Error(`${failureMessage}: ${profileName}`))
    return false
  }

  async function configureProfile(profileName: string): Promise<boolean> {
    const optionAsMetaEnabled = await setProfileBoolean(
      profileName,
      'useOptionAsMetaKey',
      'bool',
      true,
      'Failed to enable Option as Meta key for Terminal.app profile',
    )
    const audioBellDisabled = await setProfileBoolean(
      profileName,
      'Bell',
      'bool',
      false,
      'Failed to disable audio bell for Terminal.app profile',
    )
    return optionAsMetaEnabled || audioBellDisabled
  }

  return async function configureAppleTerminal(): Promise<TerminalSetupOutcome> {
    try {
      const backupPath = await system.backupPreferences()
      if (!backupPath) {
        throw new Error(
          'Failed to create backup of Terminal.app preferences, bailing out',
        )
      }

      const defaultProfile = await system.runFile('defaults', [
        'read',
        'com.apple.Terminal',
        'Default Window Settings',
      ])
      if (defaultProfile.code !== 0 || !defaultProfile.stdout.trim()) {
        throw new Error('Failed to read default Terminal.app profile')
      }

      const startupProfile = await system.runFile('defaults', [
        'read',
        'com.apple.Terminal',
        'Startup Window Settings',
      ])
      if (startupProfile.code !== 0 || !startupProfile.stdout.trim()) {
        throw new Error('Failed to read startup Terminal.app profile')
      }

      const defaultProfileName = defaultProfile.stdout.trim()
      let wasAnyProfileUpdated = await configureProfile(defaultProfileName)
      const startupProfileName = startupProfile.stdout.trim()
      if (startupProfileName !== defaultProfileName) {
        wasAnyProfileUpdated =
          (await configureProfile(startupProfileName)) || wasAnyProfileUpdated
      }

      if (!wasAnyProfileUpdated) {
        throw new Error(
          'Failed to enable Option as Meta key or disable audio bell for any Terminal.app profile',
        )
      }

      await system.runFile('killall', ['cfprefsd'])
      system.markSetupComplete()
      return { kind: 'apple-terminal-configured' }
    } catch (error) {
      system.logError(error)
      const restoreResult = await system.restorePreferences()
      const errorMessage =
        'Failed to enable Option as Meta key for Terminal.app.'
      if (restoreResult.status === 'restored') {
        throw new Error(
          `${errorMessage} Your settings have been restored from backup.`,
        )
      }
      if (restoreResult.status === 'failed') {
        throw new Error(
          `${errorMessage} Restoring from backup failed, try manually with: defaults import com.apple.Terminal ${restoreResult.backupPath}`,
        )
      }
      throw new Error(
        `${errorMessage} No backup was available to restore from.`,
      )
    }
  }
}

export const configureAppleTerminal = createAppleTerminalConfigurator()
