/** User attributes attached to a GrowthBook experiment exposure. */
export type GrowthBookUserAttributes = {
  id: string
  sessionId: string
  deviceID: string
  platform: 'win32' | 'darwin' | 'linux'
  apiBaseUrlHost?: string
  organizationUUID?: string
  accountUUID?: string
  userType?: string
  subscriptionType?: string
  rateLimitTier?: string
  firstTokenTime?: number
  email?: string
  appVersion?: string
  github?: {
    actor?: string
    actorId?: string
    repository?: string
    repositoryId?: string
    repositoryOwner?: string
    repositoryOwnerId?: string
  }
}

/** Data required by the 1P sink for one GrowthBook assignment. */
export type GrowthBookExperimentData = {
  experimentId: string
  variationId: number
  userAttributes?: GrowthBookUserAttributes
  experimentMetadata?: Record<string, unknown>
}

export type GrowthBookExposurePort = {
  logExperiment(data: GrowthBookExperimentData): void
}

const defaultPort: GrowthBookExposurePort = {
  // Exposures before analytics composition are intentionally dropped, matching
  // the previous uninitialized 1P logger behavior.
  logExperiment: () => {},
}

let port: GrowthBookExposurePort = defaultPort

/** Install the concrete exposure sink during Bootstrap. */
export function setGrowthBookExposurePort(
  nextPort: GrowthBookExposurePort,
): void {
  port = nextPort
}

export function logGrowthBookExperiment(
  data: GrowthBookExperimentData,
): void {
  port.logExperiment(data)
}

export function resetGrowthBookExposurePort(): void {
  port = defaultPort
}
