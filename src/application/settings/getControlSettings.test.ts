import { describe, expect, test } from 'bun:test'
import { createGetControlSettingsUseCase } from './getControlSettings.js'

function createHarness(input?: {
  supportsEffort?: boolean
  resolvedEffort?: unknown
}) {
  const trace: string[] = []
  const state = { effortValue: 'configured-effort' }
  const settings = {
    effective: { model: 'disk-model' },
    sources: [{ source: 'userSettings', settings: { model: 'disk-model' } }],
  }
  const getControlSettings = createGetControlSettingsUseCase({
    getAppState: () => {
      trace.push('state')
      return state
    },
    getMainLoopModel: () => {
      trace.push('model')
      return 'runtime-model'
    },
    getEffortValue: currentState => {
      trace.push('effort:configured')
      return currentState.effortValue
    },
    modelSupportsEffort: model => {
      trace.push(`supports:${model}`)
      return input?.supportsEffort ?? true
    },
    resolveAppliedEffort: (model, effort) => {
      trace.push(`resolve:${model}:${effort}`)
      return input?.resolvedEffort ?? 'high'
    },
    getSettingsWithSources: () => {
      trace.push('settings')
      return settings
    },
  })

  return { getControlSettings, settings, trace }
}

describe('get control settings Application flow', () => {
  test('resolves supported effort before reading the fresh settings view', () => {
    const { getControlSettings, settings, trace } = createHarness()

    expect(getControlSettings()).toEqual({
      ...settings,
      applied: { model: 'runtime-model', effort: 'high' },
    })
    expect(trace).toEqual([
      'state',
      'model',
      'supports:runtime-model',
      'effort:configured',
      'resolve:runtime-model:configured-effort',
      'settings',
    ])
  })

  test('does not resolve effort for an unsupported model', () => {
    const { getControlSettings, trace } = createHarness({
      supportsEffort: false,
    })

    expect(getControlSettings().applied).toEqual({
      model: 'runtime-model',
      effort: null,
    })
    expect(trace).toEqual([
      'state',
      'model',
      'supports:runtime-model',
      'settings',
    ])
  })

  test('projects a numeric applied effort to the SDK null value', () => {
    const { getControlSettings } = createHarness({ resolvedEffort: 7 })

    expect(getControlSettings().applied).toEqual({
      model: 'runtime-model',
      effort: null,
    })
  })

  test('depends only on Domain policy and leaves the CLI handler thin', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(new URL('./getControlSettings.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf("message.request.subtype === 'get_settings'"),
      printSource.indexOf("message.request.subtype === 'stop_task'"),
    )

    expect(source).toContain('../../domain/settings/appliedSettings.js')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(handler).toContain('getControlSettings()')
    expect(handler).not.toContain('getSettingsWithSources()')
    expect(handler).not.toContain('getAppState()')
    expect(handler).not.toContain('getMainLoopModel()')
    expect(handler).not.toContain('modelSupportsEffort(')
    expect(handler).not.toContain('resolveAppliedEffort(')
  })
})
