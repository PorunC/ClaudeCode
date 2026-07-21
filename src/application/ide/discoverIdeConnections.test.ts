import { describe, expect, test } from 'bun:test'
import {
  createDetectIDEsUseCase,
  createFindAvailableIDEUseCase,
  type DetectedIDEInfo,
  type DetectIdeConnectionsDependencies,
  type IdeConnectionCandidate,
} from './discoverIdeConnections.js'

function candidate(
  overrides: Partial<IdeConnectionCandidate>,
): IdeConnectionCandidate {
  return {
    workspaceFolders: ['/workspace'],
    port: 1000,
    useWebSocket: false,
    runningInWindows: false,
    ...overrides,
  }
}

function detectionDependencies(
  candidates: readonly IdeConnectionCandidate[],
  overrides: Partial<DetectIdeConnectionsDependencies> = {},
): DetectIdeConnectionsDependencies {
  const paths = candidates.map((_, index) => `lock-${index}`)
  const candidatesByPath = new Map(
    paths.map((path, index) => [path, candidates[index]!] as const),
  )

  return {
    getSsePort: () => undefined,
    getOriginalCwd: () => '/workspace/project',
    listLockfiles: async () => paths,
    readLockfile: async path => candidatesByPath.get(path) ?? null,
    getPlatform: () => 'linux',
    shouldSkipValidityCheck: () => false,
    getWslDistroName: () => undefined,
    isWslDistroMatch: () => true,
    convertWindowsPath: path => path,
    resolvePath: path => path,
    pathSeparator: '/',
    isSupportedTerminal: () => false,
    getTerminalName: () => null,
    getParentPid: () => 50,
    getAncestorPids: async () => [],
    isProcessRunning: () => true,
    resolveConnectionHost: async () => '127.0.0.1',
    reportError: () => {},
    ...overrides,
  }
}

describe('IDE connection detection', () => {
  test('projects valid and invalid lockfiles without changing transport fields', async () => {
    const detectIDEs = createDetectIDEsUseCase(
      detectionDependencies(
        [
          candidate({
            port: 4100,
            ideName: 'Cursor',
            useWebSocket: true,
            runningInWindows: true,
            authToken: 'secret',
          }),
          candidate({
            workspaceFolders: ['/other'],
            port: 4200,
          }),
        ],
        {
          resolveConnectionHost: async runningInWindows =>
            runningInWindows ? 'gateway' : '127.0.0.1',
        },
      ),
    )

    expect(await detectIDEs(true)).toEqual([
      {
        url: 'ws://gateway:4100',
        name: 'Cursor',
        workspaceFolders: ['/workspace'],
        port: 4100,
        isValid: true,
        authToken: 'secret',
        ideRunningInWindows: true,
      },
      {
        url: 'http://127.0.0.1:4200/sse',
        name: 'IDE',
        workspaceFolders: ['/other'],
        port: 4200,
        isValid: false,
        authToken: undefined,
        ideRunningInWindows: false,
      },
    ])
    expect((await detectIDEs(false)).map(ide => ide.port)).toEqual([
      4100,
    ])
  })

  test('preserves environment-port preference and validation bypass', async () => {
    const candidates = [
      candidate({ port: 4100 }),
      candidate({ port: 4200 }),
    ]
    const preferred = createDetectIDEsUseCase(
      detectionDependencies(candidates, {
        getSsePort: () => '4200',
      }),
    )
    const bypassed = createDetectIDEsUseCase(
      detectionDependencies(
        [candidate({ workspaceFolders: ['/other'], port: 4300 })],
        { shouldSkipValidityCheck: () => true },
      ),
    )

    expect((await preferred(false)).map(ide => ide.port)).toEqual([4200])
    expect((await preferred(true)).map(ide => ide.port)).toEqual([
      4100,
      4200,
    ])
    expect((await bypassed(false))[0]?.isValid).toBe(true)
  })

  test('converts matching WSL paths and rejects another distro', async () => {
    let conversions = 0
    const detectIDEs = createDetectIDEsUseCase(
      detectionDependencies(
        [
          candidate({
            workspaceFolders: ['C:\\repo'],
            port: 4100,
            runningInWindows: true,
          }),
          candidate({
            workspaceFolders: ['\\\\wsl$\\Other\\repo'],
            port: 4200,
            runningInWindows: true,
          }),
        ],
        {
          getOriginalCwd: () => '/mnt/c/repo/src',
          getPlatform: () => 'wsl',
          getWslDistroName: () => 'Ubuntu',
          isWslDistroMatch: path => !path.includes('Other'),
          convertWindowsPath: path => {
            conversions++
            return path === 'C:\\repo' ? '/mnt/c/repo' : path
          },
        },
      ),
    )

    const result = await detectIDEs(true)
    expect(result.map(ide => ide.isValid)).toEqual([true, false])
    expect(conversions).toBe(1)
  })

  test('normalizes decomposed working directories before matching', async () => {
    const detectIDEs = createDetectIDEsUseCase(
      detectionDependencies(
        [candidate({ workspaceFolders: ['/repo/caf\u00e9'] })],
        { getOriginalCwd: () => '/repo/cafe\u0301/project' },
      ),
    )

    expect((await detectIDEs(false))[0]?.isValid).toBe(true)
  })

  test('applies terminal ancestry once per detection pass', async () => {
    let ancestorReads = 0
    const detectIDEs = createDetectIDEsUseCase(
      detectionDependencies(
        [
          candidate({ port: 4100, pid: 50 }),
          candidate({ port: 4200, pid: 40 }),
          candidate({ port: 4300 }),
          candidate({ port: 4400, pid: 30 }),
          candidate({ port: 4500, pid: 20 }),
        ],
        {
          isSupportedTerminal: () => true,
          getTerminalName: () => 'vscode',
          isProcessRunning: pid => pid !== 30,
          getAncestorPids: async (pid, depth) => {
            ancestorReads++
            expect(pid).toBe(50)
            expect(depth).toBe(10)
            return [40]
          },
        },
      ),
    )

    const result = await detectIDEs(true)
    expect(result.map(ide => ide.port)).toEqual([4100, 4200])
    expect(result.map(ide => ide.name)).toEqual(['VS Code', 'VS Code'])
    expect(ancestorReads).toBe(1)
  })

  test('reports failures and returns results completed before the failure', async () => {
    const error = new Error('host resolution failed')
    const reported: unknown[] = []
    const detectIDEs = createDetectIDEsUseCase(
      detectionDependencies(
        [candidate({ port: 4100 }), candidate({ port: 4200 })],
        {
          resolveConnectionHost: async (_runningInWindows, port) => {
            if (port === 4200) throw error
            return '127.0.0.1'
          },
          reportError: value => reported.push(value),
        },
      ),
    )

    expect((await detectIDEs(true)).map(ide => ide.port)).toEqual([4100])
    expect(reported).toEqual([error])
  })
})

describe('available IDE polling', () => {
  const detectedIde: DetectedIDEInfo = {
    name: 'Cursor',
    port: 4100,
    workspaceFolders: ['/workspace'],
    url: 'ws://127.0.0.1:4100',
    isValid: true,
  }

  test('cleans stale state, skips scroll drain, and returns one IDE', async () => {
    let now = 0
    let cleanupCalls = 0
    let scrollChecks = 0
    let detectionCalls = 0
    const findAvailableIDE = createFindAvailableIDEUseCase({
      cleanupStaleLockfiles: async () => {
        cleanupCalls++
      },
      detectIDEs: async () => {
        detectionCalls++
        return [detectedIde]
      },
      createAbortController: () => new AbortController(),
      isScrollDraining: () => scrollChecks++ === 0,
      now: () => now,
      sleep: async () => {
        now += 1000
      },
    })

    expect(await findAvailableIDE()).toBe(detectedIde)
    expect(cleanupCalls).toBe(1)
    expect(detectionCalls).toBe(1)
    expect(now).toBe(1000)
  })

  test('aborts an older in-flight search before starting another', async () => {
    let notifySleepStarted: (() => void) | undefined
    const sleepStarted = new Promise<void>(resolve => {
      notifySleepStarted = resolve
    })
    let detectionCalls = 0
    const findAvailableIDE = createFindAvailableIDEUseCase({
      cleanupStaleLockfiles: async () => {},
      detectIDEs: async () => {
        detectionCalls++
        return detectionCalls === 1 ? [] : [detectedIde]
      },
      createAbortController: () => new AbortController(),
      isScrollDraining: () => false,
      now: () => 0,
      sleep: async (_ms, signal) => {
        notifySleepStarted?.()
        await new Promise<void>(resolve => {
          if (signal.aborted) return resolve()
          signal.addEventListener('abort', () => resolve(), { once: true })
        })
      },
    })

    const first = findAvailableIDE()
    await sleepStarted
    const second = findAvailableIDE()

    expect(await second).toBe(detectedIde)
    expect(await first).toBeNull()
  })

  test('stops polling at the established thirty-second deadline', async () => {
    let now = 0
    let detectionCalls = 0
    const findAvailableIDE = createFindAvailableIDEUseCase({
      cleanupStaleLockfiles: async () => {},
      detectIDEs: async () => {
        detectionCalls++
        return []
      },
      createAbortController: () => new AbortController(),
      isScrollDraining: () => false,
      now: () => now,
      sleep: async () => {
        now += 1000
      },
    })

    expect(await findAvailableIDE()).toBeNull()
    expect(now).toBe(30_000)
    expect(detectionCalls).toBe(30)
  })
})
