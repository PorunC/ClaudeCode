// Process-scoped override used by ANT-only rate-limit simulation.
let mockBillingAccessOverride: boolean | null = null

export function getMockBillingAccessOverride(): boolean | null {
  return mockBillingAccessOverride
}

export function setMockBillingAccessOverride(value: boolean | null): void {
  mockBillingAccessOverride = value
}
