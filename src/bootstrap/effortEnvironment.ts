import {
  parseEffortEnvOverride,
  type EffortValue,
} from '../utils/effort.js'

export type EffortEnvironmentComposition = Readonly<{
  getEffortLevel(): string | undefined
}>

export type EffortEnvironmentRuntime = Readonly<{
  getRawEffortLevel(): string | undefined
  getEffortEnvOverride(): EffortValue | null | undefined
}>

/** Bind the effort environment outside command presentation code. */
export function createEffortEnvironment(
  composition: EffortEnvironmentComposition,
): EffortEnvironmentRuntime {
  return {
    getRawEffortLevel: composition.getEffortLevel,
    getEffortEnvOverride: () =>
      parseEffortEnvOverride(composition.getEffortLevel()),
  }
}

export const effortEnvironment = createEffortEnvironment({
  getEffortLevel: () => process.env.CLAUDE_CODE_EFFORT_LEVEL,
})
