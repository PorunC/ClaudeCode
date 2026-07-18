export type SkillAvailabilityProvider = (cwd: string) => Promise<boolean>

const defaultProvider: SkillAvailabilityProvider = async () => false
let provider: SkillAvailabilityProvider = defaultProvider

/** Register the command catalog adapter used while composing system prompts. */
export function setSkillAvailabilityProvider(
  nextProvider: SkillAvailabilityProvider,
): void {
  provider = nextProvider
}

export function hasInvocableSkills(cwd: string): Promise<boolean> {
  return provider(cwd)
}

export function resetSkillAvailabilityProvider(): void {
  provider = defaultProvider
}
