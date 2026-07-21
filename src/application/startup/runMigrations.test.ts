import { describe, expect, test } from 'bun:test'
import {
  CURRENT_MIGRATION_VERSION,
  runStartupMigrations,
  type StartupMigrationDependencies,
} from './runMigrations.js'

function createDependencies(
  calls: string[],
  overrides: Partial<StartupMigrationDependencies> = {},
): StartupMigrationDependencies {
  return {
    getMigrationVersion: () => 0,
    setMigrationVersion: version => calls.push(`version:${version}`),
    synchronousMigrations: [
      () => calls.push('first'),
      () => calls.push('second'),
    ],
    classifierMigration: () => calls.push('classifier'),
    internalMigration: () => calls.push('internal'),
    migrateChangelog: async () => calls.push('changelog'),
    ...overrides,
  }
}

describe('startup migration application flow', () => {
  test('runs ordered migrations before recording the current version', async () => {
    const calls: string[] = []

    runStartupMigrations(createDependencies(calls))
    await Promise.resolve()

    expect(calls).toEqual([
      'first',
      'second',
      'classifier',
      'internal',
      `version:${CURRENT_MIGRATION_VERSION}`,
      'changelog',
    ])
  })

  test('skips synchronous migrations when the version is current', async () => {
    const calls: string[] = []

    runStartupMigrations(
      createDependencies(calls, {
        getMigrationVersion: () => CURRENT_MIGRATION_VERSION,
      }),
    )
    await Promise.resolve()

    expect(calls).toEqual(['changelog'])
  })

  test('swallows changelog migration failures for a later retry', async () => {
    const calls: string[] = []
    let unhandled = false
    const onUnhandled = () => {
      unhandled = true
    }
    process.on('unhandledRejection', onUnhandled)

    try {
      runStartupMigrations(
        createDependencies(calls, {
          migrateChangelog: async () => {
            throw new Error('temporary failure')
          },
        }),
      )
      await Promise.resolve()
      await Promise.resolve()
      expect(unhandled).toBe(false)
    } finally {
      process.removeListener('unhandledRejection', onUnhandled)
    }
  })
})
