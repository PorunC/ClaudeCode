export type SetProactiveEnabledDependencies = Readonly<{
  isActive(): boolean
  activate(source: 'command'): void
  deactivate(): void
  scheduleTick(): void
}>

/** Apply an SDK proactive-mode update without owning its runtime services. */
export function createSetProactiveEnabledUseCase(
  dependencies: SetProactiveEnabledDependencies,
): (enabled: boolean) => void {
  return enabled => {
    if (!enabled) {
      dependencies.deactivate()
      return
    }
    if (dependencies.isActive()) return

    dependencies.activate('command')
    dependencies.scheduleTick()
  }
}
