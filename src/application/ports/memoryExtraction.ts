export type MemoryExtractionPolicyPort = {
  isRolloutEnabled(): boolean
  isExtractModeActive(): boolean
}

const defaultPort: MemoryExtractionPolicyPort = {
  // Both rollout flags default to false before Bootstrap composition.
  isRolloutEnabled: () => false,
  isExtractModeActive: () => false,
}

let port: MemoryExtractionPolicyPort = defaultPort

export function setMemoryExtractionPolicyPort(
  nextPort: MemoryExtractionPolicyPort,
): void {
  port = nextPort
}

export function isExtractModeActive(): boolean {
  return port.isExtractModeActive()
}

export function isMemoryExtractionRolloutEnabled(): boolean {
  return port.isRolloutEnabled()
}

export function resetMemoryExtractionPolicyPort(): void {
  port = defaultPort
}
