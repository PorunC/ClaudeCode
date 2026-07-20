import { describe, expect, test } from 'bun:test'
import {
  createHookProcessLauncher,
  type HookProcessLauncherDependencies,
  type HookProcessSpawnOptions,
} from './launchHookProcess.js'

type SpawnCall = {
  executable: string
  args: string[]
  options: HookProcessSpawnOptions
}

function createDependencies({
  events,
  calls,
  powerShellPath = '/usr/bin/pwsh',
}: {
  events: string[]
  calls: SpawnCall[]
  powerShellPath?: string | null
}): HookProcessLauncherDependencies<{ pid: number }> {
  return {
    async getPowerShellPath() {
      events.push('powershell-path')
      return powerShellPath
    },
    buildPowerShellArgs(command) {
      events.push(`powershell-args:${command}`)
      return ['-NoProfile', '-NonInteractive', '-Command', command]
    },
    findGitBashPath() {
      events.push('git-bash-path')
      return 'C:\\Program Files\\Git\\bin\\bash.exe'
    },
    spawn(executable, args, options) {
      events.push(`spawn:${executable}`)
      calls.push({ executable, args, options })
      return { pid: 42 }
    },
  }
}

const environment = { CLAUDE_PROJECT_DIR: '/repo' }

describe('hook process launch application flow', () => {
  test('launches PowerShell with explicit argv and no shell option', async () => {
    const events: string[] = []
    const calls: SpawnCall[] = []
    const launch = createHookProcessLauncher(
      createDependencies({ events, calls }),
    )

    await expect(
      launch({
        shellType: 'powershell',
        originalCommand: 'Write-Output ok',
        command: 'Write-Output final',
        env: environment,
        cwd: '/repo',
        isWindows: true,
      }),
    ).resolves.toEqual({ pid: 42 })
    expect(events).toEqual([
      'powershell-path',
      'powershell-args:Write-Output final',
      'spawn:/usr/bin/pwsh',
    ])
    expect(calls).toEqual([
      {
        executable: '/usr/bin/pwsh',
        args: [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Write-Output final',
        ],
        options: {
          env: environment,
          cwd: '/repo',
          windowsHide: true,
        },
      },
    ])
  })

  test('preserves the missing PowerShell error without spawning', async () => {
    const events: string[] = []
    const calls: SpawnCall[] = []
    const launch = createHookProcessLauncher(
      createDependencies({ events, calls, powerShellPath: null }),
    )

    await expect(
      launch({
        shellType: 'powershell',
        originalCommand: 'script.ps1',
        command: 'final.ps1',
        env: environment,
        cwd: '/repo',
        isWindows: true,
      }),
    ).rejects.toThrow(
      'Hook "script.ps1" has shell: \'powershell\' but no PowerShell ' +
        'executable (pwsh or powershell) was found on PATH. Install ' +
        'PowerShell, or remove "shell": "powershell" to use bash.',
    )
    expect(events).toEqual(['powershell-path'])
    expect(calls).toEqual([])
  })

  test('launches Windows bash through the resolved Git Bash path', async () => {
    const events: string[] = []
    const calls: SpawnCall[] = []
    const launch = createHookProcessLauncher(
      createDependencies({ events, calls }),
    )

    await launch({
      shellType: 'bash',
      originalCommand: 'echo ok',
      command: 'echo final',
      env: environment,
      cwd: 'C:\\repo',
      isWindows: true,
    })

    expect(events).toEqual([
      'git-bash-path',
      'spawn:echo final',
    ])
    expect(calls[0]).toEqual({
      executable: 'echo final',
      args: [],
      options: {
        env: environment,
        cwd: 'C:\\repo',
        shell: 'C:\\Program Files\\Git\\bin\\bash.exe',
        windowsHide: true,
      },
    })
  })

  test('launches non-Windows bash through the platform shell', async () => {
    const events: string[] = []
    const calls: SpawnCall[] = []
    const launch = createHookProcessLauncher(
      createDependencies({ events, calls }),
    )

    await launch({
      shellType: 'bash',
      originalCommand: 'echo ok',
      command: 'echo final',
      env: environment,
      cwd: '/repo',
      isWindows: false,
    })

    expect(events).toEqual(['spawn:echo final'])
    expect(calls[0]).toEqual({
      executable: 'echo final',
      args: [],
      options: {
        env: environment,
        cwd: '/repo',
        shell: true,
        windowsHide: true,
      },
    })
  })
})
