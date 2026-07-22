import { describe, expect, test } from 'bun:test'
import {
  createCommandAvailability,
  type CommandAvailabilityEnvironment,
} from './commandAvailability.js'

function setup(
  environment: CommandAvailabilityEnvironment = {},
  overrides: Partial<{
    essentialTrafficOnly: boolean
    policyAllowed: boolean
    overageAllowed: boolean
    subscriptionType: string
  }> = {},
) {
  let currentEnvironment = environment
  const availability = createCommandAvailability({
    getEnvironment: () => currentEnvironment,
    isEssentialTrafficOnly: () => overrides.essentialTrafficOnly ?? false,
    isPolicyAllowed: () => overrides.policyAllowed ?? true,
    isOverageProvisioningAllowed: () => overrides.overageAllowed ?? true,
    getSubscriptionType: () => overrides.subscriptionType,
  })
  return {
    availability,
    setEnvironment(next: CommandAvailabilityEnvironment) {
      currentEnvironment = next
    },
  }
}

describe('command availability composition', () => {
  test('preserves default and internal command visibility', () => {
    const { availability, setEnvironment } = setup()
    expect(availability.isInternalUser()).toBe(false)
    expect(availability.isCompactEnabled()).toBe(true)
    expect(availability.isDoctorEnabled()).toBe(true)
    expect(availability.isLoginEnabled()).toBe(true)
    expect(availability.isInstallGitHubAppEnabled()).toBe(true)
    expect(availability.isUpgradeEnabled()).toBe(true)
    expect(availability.isFeedbackEnabled()).toBe(true)
    expect(availability.isExtraUsageAllowed()).toBe(true)

    setEnvironment({ USER_TYPE: 'ant' })
    expect(availability.isInternalUser()).toBe(true)
    expect(availability.isFeedbackEnabled()).toBe(false)
  })

  test('reads truthy disable flags on every call', () => {
    const { availability, setEnvironment } = setup({
      DISABLE_COMPACT: 'true',
      DISABLE_DOCTOR_COMMAND: '1',
      DISABLE_EXTRA_USAGE_COMMAND: 'yes',
      DISABLE_FEEDBACK_COMMAND: 'true',
      DISABLE_INSTALL_GITHUB_APP_COMMAND: '1',
      DISABLE_LOGIN_COMMAND: 'yes',
      DISABLE_UPGRADE_COMMAND: 'true',
    })

    expect(availability.isCompactEnabled()).toBe(false)
    expect(availability.isDoctorEnabled()).toBe(false)
    expect(availability.isExtraUsageAllowed()).toBe(false)
    expect(availability.isFeedbackEnabled()).toBe(false)
    expect(availability.isInstallGitHubAppEnabled()).toBe(false)
    expect(availability.isLoginEnabled()).toBe(false)
    expect(availability.isUpgradeEnabled()).toBe(false)

    setEnvironment({})
    expect(availability.isCompactEnabled()).toBe(true)
    expect(availability.isDoctorEnabled()).toBe(true)
  })

  test('preserves policy, provider, privacy, entitlement, and tier gates', () => {
    expect(
      setup({ CLAUDE_CODE_USE_BEDROCK: '1' }).availability.isFeedbackEnabled(),
    ).toBe(false)
    expect(
      setup({}, { essentialTrafficOnly: true }).availability.isFeedbackEnabled(),
    ).toBe(false)
    expect(
      setup({}, { policyAllowed: false }).availability.isFeedbackEnabled(),
    ).toBe(false)
    expect(
      setup({}, { overageAllowed: false }).availability.isExtraUsageAllowed(),
    ).toBe(false)
    expect(
      setup({}, { subscriptionType: 'enterprise' }).availability.isUpgradeEnabled(),
    ).toBe(false)
  })
})
