import axios from 'axios'
import * as os from 'os'
import { join } from 'path'
import type { IdeExtensionInstallationStatus } from '../../application/ide/initializeIdeIntegration.js'
import {
  isJetBrainsIde,
  isVSCodeIde,
  type IdeType,
} from '../../domain/ide/identity.js'
import { logEvent } from '../../services/analytics/index.js'
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js'
import {
  execFileNoThrow,
  execFileNoThrowWithCwd,
  execSyncWithDefaults_DEPRECATED,
} from '../../utils/execFileNoThrow.js'
import { isJetBrainsPluginInstalledCached } from '../../utils/jetbrains.js'
import { logError } from '../../utils/log.js'
import { getPlatform, type Platform } from '../../utils/platform.js'
import { lt } from '../../utils/semver.js'
import { sleep } from '../../utils/sleep.js'
import { getFsImplementation } from '../filesystem/fsProvider.js'

const EXTENSION_ID =
  process.env.USER_TYPE === 'ant'
    ? 'anthropic.claude-code-internal'
    : 'anthropic.claude-code'

export async function maybeInstallIDEExtension(
  ideType: IdeType,
): Promise<IdeExtensionInstallationStatus | null> {
  try {
    const installedVersion = await installIDEExtension(ideType)
    logEvent('tengu_ext_installed', {})

    const globalConfig = getGlobalConfig()
    if (!globalConfig.diffTool) {
      saveGlobalConfig(current => ({ ...current, diffTool: 'auto' }))
    }
    return {
      installed: true,
      error: null,
      installedVersion,
      ideType,
    }
  } catch (error) {
    logEvent('tengu_ext_install_error', {})
    const message = error instanceof Error ? error.message : String(error)
    logError(error)
    return {
      installed: false,
      error: message,
      installedVersion: null,
      ideType,
    }
  }
}

export async function isIDEExtensionInstalled(
  ideType: IdeType,
): Promise<boolean> {
  if (isVSCodeIde(ideType)) {
    const command = await getVSCodeIDECommand(ideType)
    if (command) {
      try {
        const result = await execFileNoThrowWithCwd(
          command,
          ['--list-extensions'],
          { env: getInstallationEnv() },
        )
        if (result.stdout?.includes(EXTENSION_ID)) return true
      } catch {
        // Preserve the established best-effort installation check.
      }
    }
  } else if (isJetBrainsIde(ideType)) {
    return await isJetBrainsPluginInstalledCached(ideType)
  }
  return false
}

async function installIDEExtension(ideType: IdeType): Promise<string | null> {
  if (isVSCodeIde(ideType)) {
    const command = await getVSCodeIDECommand(ideType)

    if (command) {
      if (process.env.USER_TYPE === 'ant') {
        return await installFromArtifactory(command)
      }
      let version = await getInstalledVSCodeExtensionVersion(command)
      if (!version || lt(version, getClaudeCodeVersion())) {
        await sleep(500)
        const result = await execFileNoThrowWithCwd(
          command,
          ['--force', '--install-extension', 'anthropic.claude-code'],
          { env: getInstallationEnv() },
        )
        if (result.code !== 0) {
          throw new Error(`${result.code}: ${result.error} ${result.stderr}`)
        }
        version = getClaudeCodeVersion()
      }
      return version
    }
  }
  return null
}

export function createIdeInstallationEnvironment(
  platform: Platform,
  environment: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv | undefined {
  if (platform === 'linux') {
    return { ...environment, DISPLAY: '' }
  }
  return undefined
}

function getInstallationEnv(): NodeJS.ProcessEnv | undefined {
  return createIdeInstallationEnvironment(getPlatform(), process.env)
}

function getClaudeCodeVersion(): string {
  return MACRO.VERSION
}

export function parseInstalledVSCodeExtensionVersion(
  stdout: string | undefined,
): string | null {
  const lines = stdout?.split('\n') || []
  for (const line of lines) {
    const [extensionId, version] = line.split('@')
    if (extensionId === 'anthropic.claude-code' && version) return version
  }
  return null
}

async function getInstalledVSCodeExtensionVersion(
  command: string,
): Promise<string | null> {
  const { stdout } = await execFileNoThrow(
    command,
    ['--list-extensions', '--show-versions'],
    { env: getInstallationEnv() },
  )
  return parseInstalledVSCodeExtensionVersion(stdout)
}

const VSCODE_APP_EXECUTABLES: Readonly<Record<string, string>> = {
  'Visual Studio Code.app': 'code',
  'Cursor.app': 'cursor',
  'Windsurf.app': 'windsurf',
  'Visual Studio Code - Insiders.app': 'code',
  'VSCodium.app': 'codium',
}

export function findVSCodeCommandInProcessCommand(
  command: string,
): string | null {
  const pathToExecutable = '/Contents/MacOS/Electron'
  for (const [appName, executableName] of Object.entries(
    VSCODE_APP_EXECUTABLES,
  )) {
    const appIndex = command.indexOf(appName + pathToExecutable)
    if (appIndex !== -1) {
      const folderPathEnd = appIndex + appName.length
      return (
        command.substring(0, folderPathEnd) +
        '/Contents/Resources/app/bin/' +
        executableName
      )
    }
  }
  return null
}

function getVSCodeIDECommandByParentProcess(): string | null {
  try {
    if (getPlatform() !== 'macos') return null

    let pid = process.ppid
    for (let index = 0; index < 10; index++) {
      if (!pid || pid === 0 || pid === 1) break

      const command = execSyncWithDefaults_DEPRECATED(
        // eslint-disable-next-line custom-rules/no-direct-ps-commands
        `ps -o command= -p ${pid}`,
      )?.trim()
      if (command) {
        const executable = findVSCodeCommandInProcessCommand(command)
        if (executable) return executable
      }

      const parentPid = execSyncWithDefaults_DEPRECATED(
        // eslint-disable-next-line custom-rules/no-direct-ps-commands
        `ps -o ppid= -p ${pid}`,
      )?.trim()
      if (!parentPid) break
      pid = parseInt(parentPid.trim())
    }
    return null
  } catch {
    return null
  }
}

export function getFallbackVSCodeIdeCommand(
  ideType: IdeType,
  platform: Platform,
): string | null {
  const extension = platform === 'windows' ? '.cmd' : ''
  switch (ideType) {
    case 'vscode':
      return 'code' + extension
    case 'cursor':
      return 'cursor' + extension
    case 'windsurf':
      return 'windsurf' + extension
    default:
      return null
  }
}

async function getVSCodeIDECommand(
  ideType: IdeType,
): Promise<string | null> {
  const parentExecutable = getVSCodeIDECommandByParentProcess()
  if (parentExecutable) {
    try {
      await getFsImplementation().stat(parentExecutable)
      return parentExecutable
    } catch {
      // Fall back to the command name when the parent path is unavailable.
    }
  }
  return getFallbackVSCodeIdeCommand(ideType, getPlatform())
}

export async function isCursorInstalled(): Promise<boolean> {
  const result = await execFileNoThrow('cursor', ['--version'])
  return result.code === 0
}

export async function isWindsurfInstalled(): Promise<boolean> {
  const result = await execFileNoThrow('windsurf', ['--version'])
  return result.code === 0
}

export async function isVSCodeInstalled(): Promise<boolean> {
  const result = await execFileNoThrow('code', ['--help'])
  return (
    result.code === 0 && Boolean(result.stdout?.includes('Visual Studio Code'))
  )
}

async function installFromArtifactory(command: string): Promise<string> {
  const npmrcPath = join(os.homedir(), '.npmrc')
  let authToken: string | null = null
  const fs = getFsImplementation()

  try {
    const npmrcContent = await fs.readFile(npmrcPath, { encoding: 'utf8' })
    const lines = npmrcContent.split('\n')
    for (const line of lines) {
      const match = line.match(
        /\/\/artifactory\.infra\.ant\.dev\/artifactory\/api\/npm\/npm-all\/:_authToken=(.+)/,
      )
      if (match?.[1]) {
        authToken = match[1].trim()
        break
      }
    }
  } catch (error) {
    logError(error)
    throw new Error(`Failed to read npm authentication: ${error}`)
  }

  if (!authToken) {
    throw new Error('No artifactory auth token found in ~/.npmrc')
  }

  const versionUrl =
    'https://artifactory.infra.ant.dev/artifactory/armorcode-claude-code-internal/claude-vscode-releases/stable'

  try {
    const versionResponse = await axios.get(versionUrl, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
    const version = versionResponse.data.trim()
    if (!version) {
      throw new Error('No version found in artifactory response')
    }

    const vsixUrl = `https://artifactory.infra.ant.dev/artifactory/armorcode-claude-code-internal/claude-vscode-releases/${version}/claude-code.vsix`
    const tempVsixPath = join(
      os.tmpdir(),
      `claude-code-${version}-${Date.now()}.vsix`,
    )

    try {
      const vsixResponse = await axios.get(vsixUrl, {
        headers: { Authorization: `Bearer ${authToken}` },
        responseType: 'stream',
      })
      const writeStream =
        getFsImplementation().createWriteStream(tempVsixPath)
      await new Promise<void>((resolve, reject) => {
        vsixResponse.data.pipe(writeStream)
        writeStream.on('finish', resolve)
        writeStream.on('error', reject)
      })

      await sleep(500)
      const result = await execFileNoThrowWithCwd(
        command,
        ['--force', '--install-extension', tempVsixPath],
        { env: getInstallationEnv() },
      )
      if (result.code !== 0) {
        throw new Error(`${result.code}: ${result.error} ${result.stderr}`)
      }
      return version
    } finally {
      try {
        await fs.unlink(tempVsixPath)
      } catch {
        // Ignore cleanup errors.
      }
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(
        `Failed to fetch extension version from artifactory: ${error.message}`,
      )
    }
    throw error
  }
}
