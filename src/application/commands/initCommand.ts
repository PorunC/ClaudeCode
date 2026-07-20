import type { InitVariant } from '../../domain/commands/initVariant.js'

export type InitCommandDependencies = Readonly<{
  resolveVariant(): InitVariant
  markProjectOnboardingComplete(): void
}>

export type InitCommandUseCase = Readonly<{
  getVariant(): InitVariant
  preparePrompt(): InitVariant
}>

/** Coordinate live variant lookup and the onboarding side effect for `/init`. */
export function createInitCommandUseCase(
  dependencies: InitCommandDependencies,
): InitCommandUseCase {
  return {
    getVariant: () => dependencies.resolveVariant(),
    preparePrompt: () => {
      dependencies.markProjectOnboardingComplete()
      return dependencies.resolveVariant()
    },
  }
}
