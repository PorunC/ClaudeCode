import { afterEach, describe, expect, test } from 'bun:test'
import {
  clearMockHeaders,
  setMockBillingAccess,
} from '../../services/mockRateLimits.js'
import {
  hasClaudeAiBillingAccess,
  setMockBillingAccessOverride as setLegacyOverride,
} from '../../utils/billing.js'
import {
  getMockBillingAccessOverride,
  setMockBillingAccessOverride,
} from './accessOverride.js'

const originalUserType = process.env.USER_TYPE

describe('mock billing access override', () => {
  afterEach(() => {
    clearMockHeaders()
    if (originalUserType === undefined) delete process.env.USER_TYPE
    else process.env.USER_TYPE = originalUserType
  })

  test('keeps the legacy billing facade connected to the adapter', () => {
    setLegacyOverride(false)
    expect(getMockBillingAccessOverride()).toBe(false)
    expect(hasClaudeAiBillingAccess()).toBe(false)

    setMockBillingAccessOverride(true)
    expect(hasClaudeAiBillingAccess()).toBe(true)
  })

  test('preserves ANT-only mock service setup and cleanup', () => {
    process.env.USER_TYPE = 'ant'

    setMockBillingAccess(true)
    expect(getMockBillingAccessOverride()).toBe(true)

    clearMockHeaders()
    expect(getMockBillingAccessOverride()).toBeNull()
  })
})
