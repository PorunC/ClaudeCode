import { describe, expect, test } from 'bun:test'
import {
  formatSettingsSourceProperties,
  type SettingsSourceProperty,
} from './settingsSourceProperties.js'

function property(value: string[]): SettingsSourceProperty[] {
  return [{ label: 'Setting sources', value }]
}

describe('Settings source property presentation', () => {
  test('preserves ordinary source labels and order', () => {
    expect(
      formatSettingsSourceProperties({
        sourcesWithSettings: [
          'userSettings',
          'projectSettings',
          'localSettings',
          'flagSettings',
        ],
        policyOrigin: null,
        managedFileSettingsPresence: null,
      }),
    ).toEqual(
      property([
        'User settings',
        'Shared project settings',
        'Project local settings',
        'Command line arguments',
      ]),
    )
  })

  test('preserves non-file policy origin labels', () => {
    const cases = [
      ['remote', 'Enterprise managed settings (remote)'],
      ['plist', 'Enterprise managed settings (plist)'],
      ['hklm', 'Enterprise managed settings (HKLM)'],
      ['hkcu', 'Enterprise managed settings (HKCU)'],
    ] as const

    for (const [policyOrigin, label] of cases) {
      expect(
        formatSettingsSourceProperties({
          sourcesWithSettings: ['policySettings'],
          policyOrigin,
          managedFileSettingsPresence: null,
        }),
      ).toEqual(property([label]))
    }
  })

  test('preserves managed file presence labels', () => {
    const cases = [
      [true, true, 'Enterprise managed settings (file + drop-ins)'],
      [false, true, 'Enterprise managed settings (drop-ins)'],
      [true, false, 'Enterprise managed settings (file)'],
      [false, false, 'Enterprise managed settings (file)'],
    ] as const

    for (const [hasBase, hasDropIns, label] of cases) {
      expect(
        formatSettingsSourceProperties({
          sourcesWithSettings: ['policySettings'],
          policyOrigin: 'file',
          managedFileSettingsPresence: { hasBase, hasDropIns },
        }),
      ).toEqual(property([label]))
    }
  })

  test('skips a policy source without an active origin', () => {
    expect(
      formatSettingsSourceProperties({
        sourcesWithSettings: ['policySettings', 'flagSettings'],
        policyOrigin: null,
        managedFileSettingsPresence: null,
      }),
    ).toEqual(property(['Command line arguments']))
  })

  test('preserves the empty Setting sources property', () => {
    expect(
      formatSettingsSourceProperties({
        sourcesWithSettings: [],
        policyOrigin: null,
        managedFileSettingsPresence: null,
      }),
    ).toEqual(property([]))
  })

  test('does not own settings, filesystem, or Bootstrap reads', async () => {
    const source = await Bun.file(
      new URL('./settingsSourceProperties.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('getSettingsForSource')
    expect(source).not.toContain('getPolicySettingsOrigin')
    expect(source).not.toContain('/utils/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('process.')
  })
})
