import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import doctorCommand from './index.js'

describe('doctor command composition', () => {
  test('requires the command registry loader to be composed', async () => {
    await expect(doctorCommand.load()).rejects.toThrow(
      'Doctor command runtime was not configured',
    )
  })

  test('preserves the live disable environment gate', () => {
    const previous = process.env.DISABLE_DOCTOR_COMMAND

    try {
      delete process.env.DISABLE_DOCTOR_COMMAND
      expect(doctorCommand.isEnabled?.()).toBe(true)

      process.env.DISABLE_DOCTOR_COMMAND = 'yes'
      expect(doctorCommand.isEnabled?.()).toBe(false)

      process.env.DISABLE_DOCTOR_COMMAND = 'false'
      expect(doctorCommand.isEnabled?.()).toBe(true)
    } finally {
      if (previous === undefined) {
        delete process.env.DISABLE_DOCTOR_COMMAND
      } else {
        process.env.DISABLE_DOCTOR_COMMAND = previous
      }
    }
  })

  test('lets Bootstrap own the production implementation edge', () => {
    const indexSource = readFileSync(
      new URL('./index.ts', import.meta.url),
      'utf8',
    )
    const indexImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      indexSource,
    )

    expect(
      indexImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './doctor.js',
      ),
    ).toBe(false)

    const bootstrapSource = readFileSync(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
      'utf8',
    )
    expect(bootstrapSource).toContain(
      "configureDoctorCommandLoader(() => import('../commands/doctor/doctor.js'))",
    )
  })
})
