import { describe, expect, test } from 'bun:test'
import {
  shouldSkipHookDueToTrust,
  type HookTrustDependencies,
} from './hookTrust.js'

function createDependencies({
  nonInteractive,
  trusted,
  events,
}: {
  nonInteractive: boolean
  trusted: boolean
  events: string[]
}): HookTrustDependencies {
  return {
    isNonInteractiveSession() {
      events.push('session-mode')
      return nonInteractive
    },
    hasAcceptedWorkspaceTrust() {
      events.push('workspace-trust')
      return trusted
    },
  }
}

describe('hook workspace trust application policy', () => {
  test('allows non-interactive hooks without reading workspace trust', () => {
    const events: string[] = []
    const dependencies = createDependencies({
      nonInteractive: true,
      trusted: false,
      events,
    })

    expect(shouldSkipHookDueToTrust(dependencies)).toBe(false)
    expect(events).toEqual(['session-mode'])
  })

  test('allows interactive hooks after workspace trust is accepted', () => {
    const events: string[] = []
    const dependencies = createDependencies({
      nonInteractive: false,
      trusted: true,
      events,
    })

    expect(shouldSkipHookDueToTrust(dependencies)).toBe(false)
    expect(events).toEqual(['session-mode', 'workspace-trust'])
  })

  test('blocks interactive hooks before workspace trust is accepted', () => {
    const events: string[] = []
    const dependencies = createDependencies({
      nonInteractive: false,
      trusted: false,
      events,
    })

    expect(shouldSkipHookDueToTrust(dependencies)).toBe(true)
    expect(events).toEqual(['session-mode', 'workspace-trust'])
  })
})
