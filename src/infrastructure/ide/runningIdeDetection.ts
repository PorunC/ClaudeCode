import { execa } from 'execa'
import type { IdeType } from '../../domain/ide/identity.js'
import { logError } from '../../utils/log.js'
import { getPlatform, type Platform } from '../../utils/platform.js'

type IdeProcessDetectionConfig = Readonly<{
  processKeywordsMac: readonly string[]
  processKeywordsWindows: readonly string[]
  processKeywordsLinux: readonly string[]
}>

const IDE_PROCESS_DETECTION_CONFIGS: Readonly<
  Record<IdeType, IdeProcessDetectionConfig>
> = {
  cursor: {
    processKeywordsMac: ['Cursor Helper', 'Cursor.app'],
    processKeywordsWindows: ['cursor.exe'],
    processKeywordsLinux: ['cursor'],
  },
  windsurf: {
    processKeywordsMac: ['Windsurf Helper', 'Windsurf.app'],
    processKeywordsWindows: ['windsurf.exe'],
    processKeywordsLinux: ['windsurf'],
  },
  vscode: {
    processKeywordsMac: ['Visual Studio Code', 'Code Helper'],
    processKeywordsWindows: ['code.exe'],
    processKeywordsLinux: ['code'],
  },
  intellij: {
    processKeywordsMac: ['IntelliJ IDEA'],
    processKeywordsWindows: ['idea64.exe'],
    processKeywordsLinux: ['idea', 'intellij'],
  },
  pycharm: {
    processKeywordsMac: ['PyCharm'],
    processKeywordsWindows: ['pycharm64.exe'],
    processKeywordsLinux: ['pycharm'],
  },
  webstorm: {
    processKeywordsMac: ['WebStorm'],
    processKeywordsWindows: ['webstorm64.exe'],
    processKeywordsLinux: ['webstorm'],
  },
  phpstorm: {
    processKeywordsMac: ['PhpStorm'],
    processKeywordsWindows: ['phpstorm64.exe'],
    processKeywordsLinux: ['phpstorm'],
  },
  rubymine: {
    processKeywordsMac: ['RubyMine'],
    processKeywordsWindows: ['rubymine64.exe'],
    processKeywordsLinux: ['rubymine'],
  },
  clion: {
    processKeywordsMac: ['CLion'],
    processKeywordsWindows: ['clion64.exe'],
    processKeywordsLinux: ['clion'],
  },
  goland: {
    processKeywordsMac: ['GoLand'],
    processKeywordsWindows: ['goland64.exe'],
    processKeywordsLinux: ['goland'],
  },
  rider: {
    processKeywordsMac: ['Rider'],
    processKeywordsWindows: ['rider64.exe'],
    processKeywordsLinux: ['rider'],
  },
  datagrip: {
    processKeywordsMac: ['DataGrip'],
    processKeywordsWindows: ['datagrip64.exe'],
    processKeywordsLinux: ['datagrip'],
  },
  appcode: {
    processKeywordsMac: ['AppCode'],
    processKeywordsWindows: ['appcode.exe'],
    processKeywordsLinux: ['appcode'],
  },
  dataspell: {
    processKeywordsMac: ['DataSpell'],
    processKeywordsWindows: ['dataspell64.exe'],
    processKeywordsLinux: ['dataspell'],
  },
  aqua: {
    processKeywordsMac: [],
    processKeywordsWindows: ['aqua64.exe'],
    processKeywordsLinux: [],
  },
  gateway: {
    processKeywordsMac: [],
    processKeywordsWindows: ['gateway64.exe'],
    processKeywordsLinux: [],
  },
  fleet: {
    processKeywordsMac: [],
    processKeywordsWindows: ['fleet.exe'],
    processKeywordsLinux: [],
  },
  androidstudio: {
    processKeywordsMac: ['Android Studio'],
    processKeywordsWindows: ['studio64.exe'],
    processKeywordsLinux: ['android-studio'],
  },
}

export function detectIdeTypesFromProcessOutput(
  platform: Platform,
  stdout: string,
): IdeType[] {
  const runningIDEs: IdeType[] = []
  const normalizedStdout =
    platform === 'windows' || platform === 'linux'
      ? stdout.toLowerCase()
      : stdout

  for (const [ide, config] of Object.entries(
    IDE_PROCESS_DETECTION_CONFIGS,
  )) {
    const ideType = ide as IdeType
    const keywords =
      platform === 'macos'
        ? config.processKeywordsMac
        : platform === 'windows'
          ? config.processKeywordsWindows
          : platform === 'linux'
            ? config.processKeywordsLinux
            : []

    for (const keyword of keywords) {
      const candidate =
        platform === 'windows' ? keyword.toLowerCase() : keyword
      if (!normalizedStdout.includes(candidate)) continue

      if (
        platform === 'linux' &&
        ideType === 'vscode' &&
        (normalizedStdout.includes('cursor') ||
          normalizedStdout.includes('appcode'))
      ) {
        continue
      }

      runningIDEs.push(ideType)
      break
    }
  }

  return runningIDEs
}

export type RunningIdeDetectionDependencies = Readonly<{
  getPlatform(): Platform
  readProcessList(platform: Platform): Promise<string>
  reportError(error: unknown): void
}>

export type RunningIdeDetectionRuntime = Readonly<{
  detectRunningIDEs(): Promise<IdeType[]>
  detectRunningIDEsCached(): Promise<IdeType[]>
  resetDetectRunningIDEs(): void
}>

export function createRunningIdeDetectionRuntime(
  dependencies: RunningIdeDetectionDependencies,
): RunningIdeDetectionRuntime {
  let cachedRunningIDEs: IdeType[] | null = null

  async function detectRunningIDEs(): Promise<IdeType[]> {
    let result: IdeType[] = []
    try {
      const platform = dependencies.getPlatform()
      const stdout = await dependencies.readProcessList(platform)
      result = detectIdeTypesFromProcessOutput(platform, stdout)
    } catch (error) {
      dependencies.reportError(error)
    }
    cachedRunningIDEs = result
    return result
  }

  async function detectRunningIDEsCached(): Promise<IdeType[]> {
    if (cachedRunningIDEs === null) return detectRunningIDEs()
    return cachedRunningIDEs
  }

  function resetDetectRunningIDEs(): void {
    cachedRunningIDEs = null
  }

  return {
    detectRunningIDEs,
    detectRunningIDEsCached,
    resetDetectRunningIDEs,
  }
}

async function readRunningIdeProcessList(platform: Platform): Promise<string> {
  if (platform === 'macos') {
    const result = await execa(
      'ps aux | grep -E "Visual Studio Code|Code Helper|Cursor Helper|Windsurf Helper|IntelliJ IDEA|PyCharm|WebStorm|PhpStorm|RubyMine|CLion|GoLand|Rider|DataGrip|AppCode|DataSpell|Aqua|Gateway|Fleet|Android Studio" | grep -v grep',
      { shell: true, reject: false },
    )
    return result.stdout ?? ''
  }
  if (platform === 'windows') {
    const result = await execa(
      'tasklist | findstr /I "Code.exe Cursor.exe Windsurf.exe idea64.exe pycharm64.exe webstorm64.exe phpstorm64.exe rubymine64.exe clion64.exe goland64.exe rider64.exe datagrip64.exe appcode.exe dataspell64.exe aqua64.exe gateway64.exe fleet.exe studio64.exe"',
      { shell: true, reject: false },
    )
    return result.stdout ?? ''
  }
  if (platform === 'linux') {
    const result = await execa(
      'ps aux | grep -E "code|cursor|windsurf|idea|pycharm|webstorm|phpstorm|rubymine|clion|goland|rider|datagrip|dataspell|aqua|gateway|fleet|android-studio" | grep -v grep',
      { shell: true, reject: false },
    )
    return result.stdout ?? ''
  }
  return ''
}

const productionRuntime = createRunningIdeDetectionRuntime({
  getPlatform,
  readProcessList: readRunningIdeProcessList,
  reportError: logError,
})

export const detectRunningIDEs = productionRuntime.detectRunningIDEs
export const detectRunningIDEsCached =
  productionRuntime.detectRunningIDEsCached
export const resetDetectRunningIDEs = productionRuntime.resetDetectRunningIDEs
