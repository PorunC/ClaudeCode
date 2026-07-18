export type DeferredPrefetchDependencies = {
  shouldSkipForFirstRender(): boolean
  isBareMode(): boolean
  initUser(): void | Promise<unknown>
  getUserContext(): void | Promise<unknown>
  prefetchSystemContextIfSafe(): void
  getRelevantTips(): void | Promise<unknown>
  shouldPrefetchBedrock(): boolean
  prefetchBedrock(): void | Promise<unknown>
  shouldPrefetchVertex(): boolean
  prefetchVertex(): void | Promise<unknown>
  countFiles(): void | Promise<unknown>
  initializeAnalyticsGates(): void | Promise<unknown>
  prefetchOfficialMcpUrls(): void | Promise<unknown>
  refreshModelCapabilities(): void | Promise<unknown>
  initializeSettingsChangeDetector(): void | Promise<unknown>
  initializeSkillChangeDetector(): void | Promise<unknown>
  isAntBuild: boolean
  startEventLoopStallDetector(): void | Promise<unknown>
}

/** Run cache warming and housekeeping after the first interactive render. */
export function startDeferredPrefetches(
  dependencies: DeferredPrefetchDependencies,
): void {
  if (
    dependencies.shouldSkipForFirstRender() ||
    dependencies.isBareMode()
  ) {
    return
  }

  void dependencies.initUser()
  void dependencies.getUserContext()
  dependencies.prefetchSystemContextIfSafe()
  void dependencies.getRelevantTips()
  if (dependencies.shouldPrefetchBedrock()) {
    void dependencies.prefetchBedrock()
  }
  if (dependencies.shouldPrefetchVertex()) {
    void dependencies.prefetchVertex()
  }
  void dependencies.countFiles()

  void dependencies.initializeAnalyticsGates()
  void dependencies.prefetchOfficialMcpUrls()
  void dependencies.refreshModelCapabilities()

  void dependencies.initializeSettingsChangeDetector()
  if (!dependencies.isBareMode()) {
    void dependencies.initializeSkillChangeDetector()
  }

  if (dependencies.isAntBuild) {
    void dependencies.startEventLoopStallDetector()
  }
}
