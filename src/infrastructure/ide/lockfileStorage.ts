import memoize from 'lodash-es/memoize.js'
import { join, resolve, sep as pathSeparator } from 'path'
import { logForDebugging } from '../../utils/debug.js'
import { getClaudeConfigHomeDir } from '../../utils/envUtils.js'
import { errorMessage, isFsInaccessible } from '../../utils/errors.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import {
  getFsImplementation,
  type FsOperations,
} from '../filesystem/fsProvider.js'
import { WindowsToWSLConverter } from '../../utils/idePathConversion.js'
import { logError } from '../../utils/log.js'
import { getPlatform, type Platform } from '../../utils/platform.js'
import { jsonParse } from '../../utils/slowOperations.js'

type LockfileJsonContent = {
  workspaceFolders?: string[]
  pid?: number
  ideName?: string
  transport?: 'ws' | 'sse'
  runningInWindows?: boolean
  authToken?: string
}

export type IdeLockfileInfo = {
  workspaceFolders: string[]
  port: number
  pid?: number
  ideName?: string
  useWebSocket: boolean
  runningInWindows: boolean
  authToken?: string
}

type IdeLockfileFileSystem = Pick<
  FsOperations,
  'readFile' | 'readdir' | 'stat'
>

export type IdeLockfileStorageDependencies = Readonly<{
  getFs(): IdeLockfileFileSystem
  getConfigHomeDir(): string
  getPlatform(): Platform
  getWindowsUserProfile(): Promise<string | undefined>
  convertWindowsPath(path: string): string
  parseJson(content: string): unknown
  isFsInaccessible(error: unknown): error is NodeJS.ErrnoException
  logError(error: unknown): void
  logDebug(message: string): void
}>

const getWindowsUserProfile = memoize(
  async (): Promise<string | undefined> => {
    if (process.env.USERPROFILE) return process.env.USERPROFILE
    const { stdout, code } = await execFileNoThrow('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '$env:USERPROFILE',
    ])
    if (code === 0 && stdout.trim()) return stdout.trim()
    logForDebugging(
      'Unable to get Windows USERPROFILE via PowerShell - IDE detection may be incomplete',
    )
    return undefined
  },
)

const productionDependencies: IdeLockfileStorageDependencies = {
  getFs: getFsImplementation,
  getConfigHomeDir: getClaudeConfigHomeDir,
  getPlatform,
  getWindowsUserProfile,
  convertWindowsPath: path =>
    new WindowsToWSLConverter(
      process.env.WSL_DISTRO_NAME,
    ).toLocalPath(path),
  parseJson: jsonParse,
  isFsInaccessible,
  logError,
  logDebug: logForDebugging,
}

/** Enumerate candidate lockfiles newest first, skipping inaccessible paths. */
export async function getSortedIdeLockfiles(
  dependencies: IdeLockfileStorageDependencies = productionDependencies,
): Promise<string[]> {
  try {
    const ideLockFilePaths = await getIdeLockfilesPaths(dependencies)
    const fs = dependencies.getFs()
    const allLockfiles: Array<{ path: string; mtime: Date }>[] =
      await Promise.all(
        ideLockFilePaths.map(async ideLockFilePath => {
          try {
            const entries = await fs.readdir(ideLockFilePath)
            const lockEntries = entries.filter(file =>
              file.name.endsWith('.lock'),
            )
            const stats = await Promise.all(
              lockEntries.map(async file => {
                const fullPath = join(ideLockFilePath, file.name)
                try {
                  const fileStat = await fs.stat(fullPath)
                  return { path: fullPath, mtime: fileStat.mtime }
                } catch {
                  return null
                }
              }),
            )
            return stats.filter(entry => entry !== null)
          } catch (error) {
            if (!dependencies.isFsInaccessible(error)) {
              dependencies.logError(error)
            }
            return []
          }
        }),
      )

    return allLockfiles
      .flat()
      .sort((a, b) => b.mtime.getTime() - a.mtime.getTime())
      .map(file => file.path)
  } catch (error) {
    dependencies.logError(error)
    return []
  }
}

/** Read current JSON lockfiles and the historical newline-delimited format. */
export async function readIdeLockfile(
  path: string,
  dependencies: IdeLockfileStorageDependencies = productionDependencies,
): Promise<IdeLockfileInfo | null> {
  try {
    const content = await dependencies.getFs().readFile(path, {
      encoding: 'utf-8',
    })

    let workspaceFolders: string[] = []
    let pid: number | undefined
    let ideName: string | undefined
    let useWebSocket = false
    let runningInWindows = false
    let authToken: string | undefined

    try {
      const parsedContent = dependencies.parseJson(
        content,
      ) as LockfileJsonContent
      if (parsedContent.workspaceFolders) {
        workspaceFolders = parsedContent.workspaceFolders
      }
      pid = parsedContent.pid
      ideName = parsedContent.ideName
      useWebSocket = parsedContent.transport === 'ws'
      runningInWindows = parsedContent.runningInWindows === true
      authToken = parsedContent.authToken
    } catch (_) {
      workspaceFolders = content.split('\n').map(line => line.trim())
    }

    const filename = path.split(pathSeparator).pop()
    if (!filename) return null

    return {
      workspaceFolders,
      port: parseInt(filename.replace('.lock', '')),
      pid,
      ideName,
      useWebSocket,
      runningInWindows,
      authToken,
    }
  } catch (error) {
    dependencies.logError(error)
    return null
  }
}

/** Return native and WSL-visible IDE lockfile directories without pre-statting them. */
export async function getIdeLockfilesPaths(
  dependencies: IdeLockfileStorageDependencies = productionDependencies,
): Promise<string[]> {
  const paths: string[] = [join(dependencies.getConfigHomeDir(), 'ide')]

  if (dependencies.getPlatform() !== 'wsl') return paths

  const windowsHome = await dependencies.getWindowsUserProfile()
  if (windowsHome) {
    paths.push(
      resolve(
        dependencies.convertWindowsPath(windowsHome),
        '.claude',
        'ide',
      ),
    )
  }

  try {
    const usersDir = '/mnt/c/Users'
    const userDirs = await dependencies.getFs().readdir(usersDir)

    for (const user of userDirs) {
      if (!user.isDirectory() && !user.isSymbolicLink()) continue
      if (
        user.name === 'Public' ||
        user.name === 'Default' ||
        user.name === 'Default User' ||
        user.name === 'All Users'
      ) {
        continue
      }
      paths.push(join(usersDir, user.name, '.claude', 'ide'))
    }
  } catch (error: unknown) {
    if (dependencies.isFsInaccessible(error)) {
      dependencies.logDebug(
        `WSL IDE lockfile path detection failed (${error.code}): ${errorMessage(error)}`,
      )
    } else {
      dependencies.logError(error)
    }
  }
  return paths
}
