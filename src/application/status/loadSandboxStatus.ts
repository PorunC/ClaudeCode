export type SandboxStatusSnapshot = Readonly<{
  isSandboxed: boolean
}> | null

export type LoadSandboxStatus = () => SandboxStatusSnapshot

export type SandboxStatusDependencies = Readonly<{
  isSandboxingEnabled(): boolean
}>

/** Read the active sandbox state without owning build availability policy. */
export function createLoadSandboxStatusUseCase(
  dependencies: SandboxStatusDependencies,
): LoadSandboxStatus {
  return function loadSandboxStatus() {
    return { isSandboxed: dependencies.isSandboxingEnabled() }
  }
}
