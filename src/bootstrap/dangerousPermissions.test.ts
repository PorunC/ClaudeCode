import { afterEach, describe, expect, test } from 'bun:test'
import {
  CROSS_PLATFORM_CODE_EXEC,
  DANGEROUS_BASH_PATTERNS,
  findDangerousClassifierPermissions,
  isDangerousBashPermission,
  isDangerousPowerShellPermission,
  isDangerousTaskPermission,
  restoreDangerousPermissions,
  stripDangerousPermissionsForAutoMode,
} from './dangerousPermissions.js'

const originalUserType = process.env.USER_TYPE

afterEach(() => {
  if (originalUserType === undefined) delete process.env.USER_TYPE
  else process.env.USER_TYPE = originalUserType
})

describe('dangerous permission composition', () => {
  test('preserves historical permission setup facade identities', async () => {
    const legacy = await import(
      '../utils/permissions/permissionSetup.js'
    )

    expect(legacy.isDangerousBashPermission).toBe(
      isDangerousBashPermission,
    )
    expect(legacy.isDangerousPowerShellPermission).toBe(
      isDangerousPowerShellPermission,
    )
    expect(legacy.isDangerousTaskPermission).toBe(
      isDangerousTaskPermission,
    )
    expect(legacy.findDangerousClassifierPermissions).toBe(
      findDangerousClassifierPermissions,
    )
    expect(legacy.stripDangerousPermissionsForAutoMode).toBe(
      stripDangerousPermissionsForAutoMode,
    )
    expect(legacy.restoreDangerousPermissions).toBe(
      restoreDangerousPermissions,
    )
  })

  test('preserves historical dangerous pattern facade identities', async () => {
    const legacy = await import(
      '../utils/permissions/dangerousPatterns.js'
    )

    expect(legacy.CROSS_PLATFORM_CODE_EXEC).toBe(
      CROSS_PLATFORM_CODE_EXEC,
    )
    expect(legacy.DANGEROUS_BASH_PATTERNS).toBe(
      DANGEROUS_BASH_PATTERNS,
    )
  })

  test('keeps shell and legacy Agent matching behavior', () => {
    expect(isDangerousBashPermission('Bash', 'python:*')).toBe(true)
    expect(
      isDangerousPowerShellPermission('PowerShell', 'iex:*'),
    ).toBe(true)
    expect(isDangerousTaskPermission('Task', undefined)).toBe(true)
    expect(isDangerousBashPermission('Bash', 'git status')).toBe(
      false,
    )
  })

  test('reads the ant-only Tmux policy live', () => {
    const rules = [
      {
        source: 'session' as const,
        ruleBehavior: 'allow' as const,
        ruleValue: { toolName: 'Tmux' },
      },
    ]

    process.env.USER_TYPE = 'external'
    expect(findDangerousClassifierPermissions(rules, [])).toEqual([])
    process.env.USER_TYPE = 'ant'
    expect(findDangerousClassifierPermissions(rules, [])).toEqual([
      {
        ruleValue: { toolName: 'Tmux' },
        source: 'session',
        ruleDisplay: 'Tmux(*)',
        sourceDisplay: 'session',
      },
    ])
  })

  test('strips and restores production permission contexts', () => {
    const context = {
      mode: 'default' as const,
      additionalWorkingDirectories: new Map(),
      alwaysAllowRules: {
        session: ['Bash(python:*)', 'Read(file)'],
      },
      alwaysDenyRules: {},
      alwaysAskRules: {},
      isBypassPermissionsModeAvailable: false,
    }

    const stripped = stripDangerousPermissionsForAutoMode(context)
    expect(stripped.alwaysAllowRules.session).toEqual(['Read(file)'])
    expect(stripped.strippedDangerousRules).toEqual({
      session: ['Bash(python:*)'],
    })

    const restored = restoreDangerousPermissions(stripped)
    expect(restored.alwaysAllowRules.session).toEqual([
      'Read(file)',
      'Bash(python:*)',
    ])
    expect(restored.strippedDangerousRules).toBeUndefined()
  })
})
