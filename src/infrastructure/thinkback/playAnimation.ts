import { execa } from 'execa'
import { readFile } from 'fs/promises'
import { join } from 'path'
import instances from '../../ink/instances.js'
import { isENOENT, toError } from '../../utils/errors.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { pathExists } from '../../utils/file.js'
import { logError } from '../../utils/log.js'
import { getPlatform } from '../../utils/platform.js'

export type ThinkbackAnimationResult = Readonly<{
  success: boolean
  message: string
}>

type AlternateScreen = Readonly<{
  enterAlternateScreen(): void
  exitAlternateScreen(): void
}>

export type ThinkbackAnimationDependencies = Readonly<{
  readFile(path: string): Promise<unknown>
  getTerminalInstance(): AlternateScreen | undefined
  runPlayer(playerPath: string, skillDirectory: string): Promise<void>
  pathExists(path: string): Promise<boolean>
  openHtml(path: string): void
  logError(error: unknown): void
}>

const defaultDependencies: ThinkbackAnimationDependencies = {
  readFile: path => readFile(path),
  getTerminalInstance: () => instances.get(process.stdout),
  runPlayer: async (playerPath, skillDirectory) => {
    await execa('node', [playerPath], {
      stdio: 'inherit',
      cwd: skillDirectory,
      reject: false,
    })
  },
  pathExists,
  openHtml: htmlPath => {
    const platform = getPlatform()
    const openCommand =
      platform === 'macos'
        ? 'open'
        : platform === 'windows'
          ? 'start'
          : 'xdg-open'
    void execFileNoThrow(openCommand, [htmlPath])
  },
  logError,
}

export function resolveThinkbackSkillDirectory(installPath: string): string {
  return join(installPath, 'skills', 'thinkback')
}

/** Run the restored animation player while owning all terminal and process I/O. */
export function createPlayThinkbackAnimation(
  dependencies: ThinkbackAnimationDependencies = defaultDependencies,
): (skillDirectory: string) => Promise<ThinkbackAnimationResult> {
  return async skillDirectory => {
    const dataPath = join(skillDirectory, 'year_in_review.js')
    const playerPath = join(skillDirectory, 'player.js')

    try {
      await dependencies.readFile(dataPath)
    } catch (error) {
      if (isENOENT(error)) {
        return {
          success: false,
          message:
            'No animation found. Run /think-back first to generate one.',
        }
      }
      dependencies.logError(error)
      return {
        success: false,
        message: `Could not access animation data: ${toError(error).message}`,
      }
    }

    try {
      await dependencies.readFile(playerPath)
    } catch (error) {
      if (isENOENT(error)) {
        return {
          success: false,
          message:
            'Player script not found. The player.js file is missing from the thinkback skill.',
        }
      }
      dependencies.logError(error)
      return {
        success: false,
        message: `Could not access player script: ${toError(error).message}`,
      }
    }

    const terminal = dependencies.getTerminalInstance()
    if (!terminal) {
      return {
        success: false,
        message: 'Failed to access terminal instance',
      }
    }

    terminal.enterAlternateScreen()
    try {
      await dependencies.runPlayer(playerPath, skillDirectory)
    } catch {
      // Animation interruption is an established successful completion path.
    } finally {
      terminal.exitAlternateScreen()
    }

    const htmlPath = join(skillDirectory, 'year_in_review.html')
    if (await dependencies.pathExists(htmlPath)) {
      dependencies.openHtml(htmlPath)
    }
    return {
      success: true,
      message: 'Year in review animation complete!',
    }
  }
}

export const playThinkbackAnimation = createPlayThinkbackAnimation()
