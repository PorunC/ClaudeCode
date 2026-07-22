import { describe, expect, test } from 'bun:test'
import { createSetControlModelUseCases } from './setControlModel.js'

function createUseCases(trace: string[]) {
  return createSetControlModelUseCases({
    getDefaultModel: () => {
      trace.push('default:get')
      return 'resolved-default'
    },
    setActiveUserSpecifiedModel: model => trace.push(`active:${model}`),
    setModelOverride: model => trace.push(`override:${model}`),
    notifySessionModelChanged: model => trace.push(`metadata:${model}`),
    injectModelSwitchBreadcrumbs: (argument, model) =>
      trace.push(`breadcrumbs:${argument}:${model}`),
  })
}

describe('set model Application control flows', () => {
  test('resolves, applies, publishes, and records an SDK default in order', () => {
    const trace: string[] = []
    createUseCases(trace).setSdkControlModel(undefined)

    expect(trace).toEqual([
      'default:get',
      'active:resolved-default',
      'override:resolved-default',
      'metadata:resolved-default',
      'breadcrumbs:default:resolved-default',
    ])
  })

  test('preserves an explicit SDK model without reading the default', () => {
    const trace: string[] = []
    createUseCases(trace).setSdkControlModel('custom-model')

    expect(trace).toEqual([
      'active:custom-model',
      'override:custom-model',
      'metadata:custom-model',
      'breadcrumbs:custom-model:custom-model',
    ])
  })

  test('applies a bridge default without SDK-only notifications', () => {
    const trace: string[] = []
    createUseCases(trace).setBridgeModel('default')

    expect(trace).toEqual([
      'default:get',
      'active:resolved-default',
      'override:resolved-default',
    ])
  })

  test('clears a missing bridge model without reading the default', () => {
    const trace: string[] = []
    createUseCases(trace).setBridgeModel(undefined)

    expect(trace).toEqual(['active:undefined', 'override:undefined'])
  })

  test('depends only on Domain policy and injected ports', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(new URL('./setControlModel.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).toContain('../../domain/model/controlSelection.js')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(printSource.match(/setSdkControlModel\(/g)).toHaveLength(1)
    expect(printSource.match(/setBridgeModel\(/g)).toHaveLength(1)
  })
})
