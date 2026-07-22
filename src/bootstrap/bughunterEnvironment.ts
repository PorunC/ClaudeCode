export type BugHunterEnvironmentComposition = Readonly<{
  getDevBundleB64(): string | undefined
}>

export type BugHunterEnvironmentRuntime = Readonly<{
  getDevBundleB64(): string | undefined
}>

/** Bind the optional development bundle outside the review command facade. */
export function createBugHunterEnvironment(
  composition: BugHunterEnvironmentComposition,
): BugHunterEnvironmentRuntime {
  return {
    getDevBundleB64: composition.getDevBundleB64,
  }
}

export const bughunterEnvironment = createBugHunterEnvironment({
  getDevBundleB64: () => process.env.BUGHUNTER_DEV_BUNDLE_B64,
})
