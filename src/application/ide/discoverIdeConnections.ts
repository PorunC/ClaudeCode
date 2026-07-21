import { toIDEDisplayName } from '../../domain/ide/identity.js'
import { isPathWithinIdeWorkspace } from '../../domain/ide/workspaceMatching.js'

export type DetectedIDEInfo = {
  name: string
  port: number
  workspaceFolders: string[]
  url: string
  isValid: boolean
  authToken?: string
  ideRunningInWindows?: boolean
}

export type IdeDiscoveryPlatform =
  | 'macos'
  | 'windows'
  | 'wsl'
  | 'linux'
  | 'unknown'

export type IdeConnectionCandidate = Readonly<{
  workspaceFolders: string[]
  port: number
  pid?: number
  ideName?: string
  useWebSocket: boolean
  runningInWindows: boolean
  authToken?: string
}>

export type DetectIdeConnectionsDependencies = Readonly<{
  getSsePort(): string | undefined
  getOriginalCwd(): string
  listLockfiles(): Promise<string[]>
  readLockfile(path: string): Promise<IdeConnectionCandidate | null>
  getPlatform(): IdeDiscoveryPlatform
  shouldSkipValidityCheck(): boolean
  getWslDistroName(): string | undefined
  isWslDistroMatch(path: string, distroName: string): boolean
  convertWindowsPath(path: string, distroName: string): string
  resolvePath(path: string): string
  pathSeparator: string
  isSupportedTerminal(): boolean
  getTerminalName(): string | null
  getParentPid(): number
  getAncestorPids(pid: number, maxDepth: number): Promise<readonly number[]>
  isProcessRunning(pid: number): boolean
  resolveConnectionHost(
    runningInWindows: boolean,
    port: number,
  ): Promise<string>
  reportError(error: unknown): void
}>

export type DetectIDEs = (
  includeInvalid: boolean,
) => Promise<DetectedIDEInfo[]>

function createAncestorPidLookup(
  dependencies: DetectIdeConnectionsDependencies,
): () => Promise<Set<number>> {
  let promise: Promise<Set<number>> | null = null
  return () => {
    if (!promise) {
      promise = dependencies
        .getAncestorPids(dependencies.getParentPid(), 10)
        .then(pids => new Set(pids))
    }
    return promise
  }
}

function isCandidateWorkspaceValid(
  dependencies: DetectIdeConnectionsDependencies,
  candidate: IdeConnectionCandidate,
  cwd: string,
  envPort: number | null,
): boolean {
  if (dependencies.shouldSkipValidityCheck()) return true
  if (candidate.port === envPort) return true

  return candidate.workspaceFolders.some(idePath => {
    if (!idePath) return false

    let localPath = idePath
    const platform = dependencies.getPlatform()

    if (platform === 'wsl' && candidate.runningInWindows) {
      const wslDistroName = dependencies.getWslDistroName()
      if (!wslDistroName) {
        return isPathWithinIdeWorkspace(
          cwd,
          dependencies.resolvePath(localPath).normalize('NFC'),
          dependencies.pathSeparator,
          false,
        )
      }
      if (!dependencies.isWslDistroMatch(idePath, wslDistroName)) {
        return false
      }

      const resolvedOriginal = dependencies
        .resolvePath(localPath)
        .normalize('NFC')
      if (
        isPathWithinIdeWorkspace(
          cwd,
          resolvedOriginal,
          dependencies.pathSeparator,
          false,
        )
      ) {
        return true
      }

      localPath = dependencies.convertWindowsPath(
        idePath,
        wslDistroName,
      )
    }

    const resolvedPath = dependencies
      .resolvePath(localPath)
      .normalize('NFC')
    return isPathWithinIdeWorkspace(
      cwd,
      resolvedPath,
      dependencies.pathSeparator,
      platform === 'windows',
    )
  })
}

/** Discover running IDE extensions while keeping every runtime read behind a port. */
export function createDetectIDEsUseCase(
  dependencies: DetectIdeConnectionsDependencies,
): DetectIDEs {
  return async function detectIDEs(includeInvalid) {
    const detectedIDEs: DetectedIDEInfo[] = []

    try {
      const ssePort = dependencies.getSsePort()
      const envPort = ssePort ? parseInt(ssePort) : null
      const cwd = dependencies.getOriginalCwd().normalize('NFC')
      const lockfiles = await dependencies.listLockfiles()
      const lockfileInfos = await Promise.all(
        lockfiles.map(path => dependencies.readLockfile(path)),
      )
      const getAncestors = createAncestorPidLookup(dependencies)
      const needsAncestryCheck =
        dependencies.getPlatform() !== 'wsl' &&
        dependencies.isSupportedTerminal()

      for (const lockfileInfo of lockfileInfos) {
        if (!lockfileInfo) continue

        const isValid = isCandidateWorkspaceValid(
          dependencies,
          lockfileInfo,
          cwd,
          envPort,
        )
        if (!isValid && !includeInvalid) continue

        if (needsAncestryCheck) {
          const portMatchesEnv =
            envPort !== null && lockfileInfo.port === envPort
          if (!portMatchesEnv) {
            if (
              !lockfileInfo.pid ||
              !dependencies.isProcessRunning(lockfileInfo.pid)
            ) {
              continue
            }
            if (dependencies.getParentPid() !== lockfileInfo.pid) {
              const ancestors = await getAncestors()
              if (!ancestors.has(lockfileInfo.pid)) continue
            }
          }
        }

        const ideName =
          lockfileInfo.ideName ??
          (dependencies.isSupportedTerminal()
            ? toIDEDisplayName(dependencies.getTerminalName())
            : 'IDE')
        const host = await dependencies.resolveConnectionHost(
          lockfileInfo.runningInWindows,
          lockfileInfo.port,
        )
        const url = lockfileInfo.useWebSocket
          ? `ws://${host}:${lockfileInfo.port}`
          : `http://${host}:${lockfileInfo.port}/sse`

        detectedIDEs.push({
          url,
          name: ideName,
          workspaceFolders: lockfileInfo.workspaceFolders,
          port: lockfileInfo.port,
          isValid,
          authToken: lockfileInfo.authToken,
          ideRunningInWindows: lockfileInfo.runningInWindows,
        })
      }

      if (!includeInvalid && envPort) {
        const envPortMatch = detectedIDEs.filter(
          ide => ide.isValid && ide.port === envPort,
        )
        if (envPortMatch.length === 1) return envPortMatch
      }
    } catch (error) {
      dependencies.reportError(error)
    }

    return detectedIDEs
  }
}

export type FindAvailableIdeDependencies = Readonly<{
  cleanupStaleLockfiles(): Promise<void>
  detectIDEs: DetectIDEs
  createAbortController(): AbortController
  isScrollDraining(): boolean
  now(): number
  sleep(ms: number, signal: AbortSignal): Promise<void>
}>

export type FindAvailableIDE = () => Promise<DetectedIDEInfo | null>

/** Poll for one unambiguous IDE connection and cancel an older search. */
export function createFindAvailableIDEUseCase(
  dependencies: FindAvailableIdeDependencies,
): FindAvailableIDE {
  let currentSearch: AbortController | null = null

  return async function findAvailableIDE() {
    currentSearch?.abort()
    currentSearch = dependencies.createAbortController()
    const signal = currentSearch.signal

    await dependencies.cleanupStaleLockfiles()
    const startTime = dependencies.now()
    while (
      dependencies.now() - startTime < 30_000 &&
      !signal.aborted
    ) {
      if (dependencies.isScrollDraining()) {
        await dependencies.sleep(1000, signal)
        continue
      }

      const ides = await dependencies.detectIDEs(false)
      if (signal.aborted) return null
      if (ides.length === 1) return ides[0]!
      await dependencies.sleep(1000, signal)
    }
    return null
  }
}
