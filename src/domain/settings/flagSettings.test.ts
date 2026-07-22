import { describe, expect, test } from 'bun:test'
import {
  getFlagSettingsModelBreadcrumbArgument,
  mergeInlineFlagSettings,
  resolveFlagSettingsModelOverride,
} from './flagSettings.js'

describe('inline flag settings Domain policy', () => {
  test('shallow-merges top-level keys and deletes every null value', () => {
    const existing = {
      keep: true,
      removeExisting: null,
      nested: { old: true },
    }
    const incoming = {
      removeIncoming: null,
      nested: { next: true },
      model: 'opus',
    }

    expect(mergeInlineFlagSettings(existing, incoming)).toEqual({
      keep: true,
      nested: { next: true },
      model: 'opus',
    })
    expect(existing).toEqual({
      keep: true,
      removeExisting: null,
      nested: { old: true },
    })
    expect(incoming).toEqual({
      removeIncoming: null,
      nested: { next: true },
      model: 'opus',
    })
  })

  test('distinguishes an absent model from explicit nullish overrides', () => {
    expect(resolveFlagSettingsModelOverride({})).toEqual({
      type: 'unchanged',
    })
    expect(resolveFlagSettingsModelOverride({ model: null })).toEqual({
      type: 'override',
      model: undefined,
    })
    expect(resolveFlagSettingsModelOverride({ model: undefined })).toEqual({
      type: 'override',
      model: undefined,
    })
    expect(resolveFlagSettingsModelOverride({ model: 0 })).toEqual({
      type: 'override',
      model: '0',
    })
  })

  test('uses the legacy truthiness rule for breadcrumb arguments', () => {
    expect(getFlagSettingsModelBreadcrumbArgument({ model: 'opus' })).toBe(
      'opus',
    )
    expect(getFlagSettingsModelBreadcrumbArgument({ model: 0 })).toBe(
      'default',
    )
    expect(getFlagSettingsModelBreadcrumbArgument({ model: false })).toBe(
      'default',
    )
    expect(getFlagSettingsModelBreadcrumbArgument({ model: '' })).toBe(
      'default',
    )
    expect(getFlagSettingsModelBreadcrumbArgument({})).toBe('default')
  })

  test('keeps Application, CLI, settings runtime, and external systems out of Domain', async () => {
    const source = await Bun.file(
      new URL('./flagSettings.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('utils/settings')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
