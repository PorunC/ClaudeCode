import { describe, expect, test } from 'bun:test'
import type { GlobalConfig } from '../../utils/config.js'
import {
  hasIdeOnboardingDialogBeenShown,
  type IdeOnboardingStateDependencies,
  markIdeOnboardingDialogAsShown,
} from './onboardingState.js'

function createDependencies(
  terminal: string | undefined,
  initial: Record<string, boolean> = {},
): {
  dependencies: IdeOnboardingStateDependencies
  getConfig: () => GlobalConfig
  getSaveCalls: () => number
} {
  let config = {
    marker: 'preserved',
    hasIdeOnboardingBeenShown: initial,
  } as unknown as GlobalConfig
  let saveCalls = 0

  return {
    dependencies: {
      getConfig: () => config,
      getTerminal: () => terminal,
      saveConfig: updater => {
        saveCalls++
        config = updater(config)
      },
    },
    getConfig: () => config,
    getSaveCalls: () => saveCalls,
  }
}

describe('IDE onboarding state storage', () => {
  test('reads state independently for each terminal', () => {
    const cursor = createDependencies('cursor', {
      cursor: true,
      vscode: false,
    })
    const vscode = createDependencies('vscode', {
      cursor: true,
      vscode: false,
    })

    expect(
      hasIdeOnboardingDialogBeenShown(cursor.dependencies),
    ).toBeTrue()
    expect(
      hasIdeOnboardingDialogBeenShown(vscode.dependencies),
    ).toBeFalse()
  })

  test('uses the historical unknown fallback for missing terminal data', () => {
    const state = createDependencies(undefined, { unknown: true })

    expect(
      hasIdeOnboardingDialogBeenShown(state.dependencies),
    ).toBeTrue()
  })

  test('marks once while preserving config and other terminal entries', () => {
    const state = createDependencies('cursor', { vscode: true })

    markIdeOnboardingDialogAsShown(state.dependencies)
    markIdeOnboardingDialogAsShown(state.dependencies)

    expect(state.getSaveCalls()).toBe(1)
    expect(state.getConfig()).toMatchObject({
      marker: 'preserved',
      hasIdeOnboardingBeenShown: {
        cursor: true,
        vscode: true,
      },
    })
  })
})
