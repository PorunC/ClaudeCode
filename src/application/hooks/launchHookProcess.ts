export type HookProcessEnvironment = Record<string, string | undefined>

export type HookProcessSpawnOptions = {
  env: HookProcessEnvironment
  cwd: string
  shell?: boolean | string
  windowsHide: boolean
}

export type HookProcessLauncherDependencies<Process> = Readonly<{
  getPowerShellPath(): Promise<string | null>
  buildPowerShellArgs(command: string): string[]
  findGitBashPath(): string
  spawn(
    executable: string,
    args: string[],
    options: HookProcessSpawnOptions,
  ): Process
}>

export type LaunchHookProcessInput = {
  shellType: string
  originalCommand: string
  command: string
  env: HookProcessEnvironment
  cwd: string
  isWindows: boolean
}

/** Select the configured shell and launch one hook child process. */
export function createHookProcessLauncher<Process>(
  dependencies: HookProcessLauncherDependencies<Process>,
): (input: LaunchHookProcessInput) => Promise<Process> {
  return async ({
    shellType,
    originalCommand,
    command,
    env,
    cwd,
    isWindows,
  }) => {
    if (shellType === 'powershell') {
      const powerShellPath = await dependencies.getPowerShellPath()
      if (!powerShellPath) {
        throw new Error(
          `Hook "${originalCommand}" has shell: 'powershell' but no PowerShell ` +
            `executable (pwsh or powershell) was found on PATH. Install ` +
            `PowerShell, or remove "shell": "powershell" to use bash.`,
        )
      }

      return dependencies.spawn(
        powerShellPath,
        dependencies.buildPowerShellArgs(command),
        { env, cwd, windowsHide: true },
      )
    }

    const shell = isWindows ? dependencies.findGitBashPath() : true
    return dependencies.spawn(command, [], {
      env,
      cwd,
      shell,
      windowsHide: true,
    })
  }
}
