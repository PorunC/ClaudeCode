import { describe, expect, test } from 'bun:test'
import {
  applyFlagSettings,
  type ApplyFlagSettingsDependencies,
} from './applyFlagSettings.js'

function createDependencies(input?: {
  trace?: string[]
  models?: string[]
  existing?: Record<string, unknown> | null
  failOnNotify?: boolean
}): ApplyFlagSettingsDependencies<string> {
  const trace = input?.trace ?? []
  const models = [...(input?.models ?? ['model'])]
  return {
    getCurrentModel: () => {
      const model = models.shift() ?? 'model'
      trace.push(`model:get:${model}`)
      return model
    },
    getInlineSettings: () => {
      trace.push('settings:get')
      return input?.existing ?? null
    },
    setInlineSettings: settings =>
      trace.push(`settings:set:${JSON.stringify(settings)}`),
    notifySettingsChanged: () => {
      trace.push('settings:notify')
      if (input?.failOnNotify) throw new Error('notify failed')
    },
    setModelOverride: model => trace.push(`override:${model}`),
    setActiveUserSpecifiedModel: model => trace.push(`active:${model}`),
    notifySessionModelChanged: model => trace.push(`metadata:${model}`),
    injectModelSwitchBreadcrumbs: (argument, model) =>
      trace.push(`breadcrumbs:${argument}:${model}`),
  }
}

describe('apply flag settings Application flow', () => {
  test('persists, notifies, overrides, and publishes a model switch in order', () => {
    const trace: string[] = []
    applyFlagSettings(
      { model: 'opus', clear: null, effortLevel: 'high' },
      createDependencies({
        trace,
        models: ['sonnet', 'opus-resolved'],
        existing: { keep: true, clear: 'old' },
      }),
    )

    expect(trace).toEqual([
      'model:get:sonnet',
      'settings:get',
      'settings:set:{"keep":true,"model":"opus","effortLevel":"high"}',
      'settings:notify',
      'override:opus',
      'model:get:opus-resolved',
      'active:opus-resolved',
      'metadata:opus-resolved',
      'breadcrumbs:opus:opus-resolved',
    ])
  })

  test('stops after the current-model read when the model is unchanged', () => {
    const trace: string[] = []
    applyFlagSettings(
      { effortLevel: 'low' },
      createDependencies({ trace, models: ['sonnet', 'sonnet'] }),
    )

    expect(trace).toEqual([
      'model:get:sonnet',
      'settings:get',
      'settings:set:{"effortLevel":"low"}',
      'settings:notify',
      'model:get:sonnet',
    ])
  })

  test('publishes an indirect model change with the default breadcrumb argument', () => {
    const trace: string[] = []
    applyFlagSettings(
      { effortLevel: 'high' },
      createDependencies({ trace, models: ['sonnet', 'opus'] }),
    )

    expect(trace).toEqual([
      'model:get:sonnet',
      'settings:get',
      'settings:set:{"effortLevel":"high"}',
      'settings:notify',
      'model:get:opus',
      'active:opus',
      'metadata:opus',
      'breadcrumbs:default:opus',
    ])
  })

  test('clears an explicit null model override before resolving the model', () => {
    const trace: string[] = []
    applyFlagSettings(
      { model: null },
      createDependencies({ trace, models: ['opus', 'sonnet'] }),
    )

    expect(trace).toEqual([
      'model:get:opus',
      'settings:get',
      'settings:set:{}',
      'settings:notify',
      'override:undefined',
      'model:get:sonnet',
      'active:sonnet',
      'metadata:sonnet',
      'breadcrumbs:default:sonnet',
    ])
  })

  test('stringifies a falsy model override but keeps the default breadcrumb argument', () => {
    const trace: string[] = []
    applyFlagSettings(
      { model: 0 },
      createDependencies({ trace, models: ['sonnet', 'resolved-zero'] }),
    )

    expect(trace).toEqual([
      'model:get:sonnet',
      'settings:get',
      'settings:set:{"model":0}',
      'settings:notify',
      'override:0',
      'model:get:resolved-zero',
      'active:resolved-zero',
      'metadata:resolved-zero',
      'breadcrumbs:default:resolved-zero',
    ])
  })

  test('propagates notification failures before model override effects', () => {
    const trace: string[] = []
    expect(() =>
      applyFlagSettings(
        { model: 'opus' },
        createDependencies({ trace, failOnNotify: true }),
      ),
    ).toThrow('notify failed')

    expect(trace).toEqual([
      'model:get:model',
      'settings:get',
      'settings:set:{"model":"opus"}',
      'settings:notify',
    ])
  })

  test('depends only on Domain policy and injected ports', async () => {
    const source = await Bun.file(
      new URL('./applyFlagSettings.ts', import.meta.url),
    ).text()

    expect(source).toContain('../../domain/settings/flagSettings.js')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('utils/settings')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
