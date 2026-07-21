import chalk from 'chalk'
import { readFileSync } from 'fs'
import { setAllowedSettingSources, setFlagSettingsPath } from './state.js'
import { profileCheckpoint } from '../utils/startupProfiler.js'
import { eagerParseCliFlag } from '../utils/cliArgs.js'
import { errorMessage, isENOENT } from '../utils/errors.js'
import { getFsImplementation, safeResolvePath } from '../utils/fsOperations.js'
import { safeParseJSON } from '../utils/json.js'
import { parseSettingSourcesFlag } from '../utils/settings/constants.js'
import { resetSettingsCache } from '../utils/settings/settingsCache.js'
import { writeFileSync_DEPRECATED } from '../utils/slowOperations.js'
import { generateTempFilePath } from '../utils/tempfile.js'
import { logError } from '../utils/log.js'

function loadSettingsFromFlag(settingsFile: string): void {
  try {
    const trimmedSettings = settingsFile.trim()
    const looksLikeJson =
      trimmedSettings.startsWith('{') && trimmedSettings.endsWith('}')
    let settingsPath: string
    if (looksLikeJson) {
      const parsedJson = safeParseJSON(trimmedSettings)
      if (!parsedJson) {
        process.stderr.write(
          chalk.red('Error: Invalid JSON provided to --settings\n'),
        )
        process.exit(1)
      }

      // Stable paths preserve the API prompt cache across SDK subprocesses.
      settingsPath = generateTempFilePath('claude-settings', '.json', {
        contentHash: trimmedSettings,
      })
      writeFileSync_DEPRECATED(settingsPath, trimmedSettings, 'utf8')
    } else {
      const { resolvedPath: resolvedSettingsPath } = safeResolvePath(
        getFsImplementation(),
        settingsFile,
      )
      try {
        readFileSync(resolvedSettingsPath, 'utf8')
      } catch (error) {
        if (isENOENT(error)) {
          process.stderr.write(
            chalk.red(
              `Error: Settings file not found: ${resolvedSettingsPath}\n`,
            ),
          )
          process.exit(1)
        }
        throw error
      }
      settingsPath = resolvedSettingsPath
    }
    setFlagSettingsPath(settingsPath)
    resetSettingsCache()
  } catch (error) {
    if (error instanceof Error) {
      logError(error)
    }
    process.stderr.write(
      chalk.red(`Error processing settings: ${errorMessage(error)}\n`),
    )
    process.exit(1)
  }
}

function loadSettingSourcesFromFlag(settingSourcesArg: string): void {
  try {
    const sources = parseSettingSourcesFlag(settingSourcesArg)
    setAllowedSettingSources(sources)
    resetSettingsCache()
  } catch (error) {
    if (error instanceof Error) {
      logError(error)
    }
    process.stderr.write(
      chalk.red(
        `Error processing --setting-sources: ${errorMessage(error)}\n`,
      ),
    )
    process.exit(1)
  }
}

/** Parse settings flags before init so every startup reader sees the same scope. */
export function eagerLoadSettings(): void {
  profileCheckpoint('eagerLoadSettings_start')
  const settingsFile = eagerParseCliFlag('--settings')
  if (settingsFile) {
    loadSettingsFromFlag(settingsFile)
  }

  const settingSourcesArg = eagerParseCliFlag('--setting-sources')
  if (settingSourcesArg !== undefined) {
    loadSettingSourcesFromFlag(settingSourcesArg)
  }
  profileCheckpoint('eagerLoadSettings_end')
}
