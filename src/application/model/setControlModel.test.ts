import { describe, expect, test } from 'bun:test'
import {
  createInteractiveRemoteControlModelHandler,
  createSetControlModelUseCases,
} from './setControlModel.js'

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

  test('applies interactive overrides before projecting session state', () => {
    type State = { model: string | null; retained: string }
    const trace: string[] = []
    let currentState: State = { model: 'old-model', retained: 'value' }
    const handleModel = createInteractiveRemoteControlModelHandler<State>({
      setModelOverride: model => trace.push(`override:${model}`),
      getSessionModel(state) {
        trace.push('session:get')
        return state.model
      },
      setSessionModel(state, model) {
        trace.push(`session:set:${model}`)
        return { ...state, model }
      },
    })

    handleModel({
      model: 'default',
      updateState(updater) {
        trace.push('state:update')
        currentState = updater(currentState)
      },
    })

    expect(currentState).toEqual({ model: null, retained: 'value' })
    expect(trace).toEqual([
      'override:null',
      'state:update',
      'session:get',
      'session:set:null',
    ])
  })

  test('preserves matching interactive session state references', () => {
    type State = { model: string | null }
    const initial: State = { model: 'custom-model' }
    let currentState = initial
    const trace: string[] = []
    const handleModel = createInteractiveRemoteControlModelHandler<State>({
      setModelOverride: model => trace.push(`override:${model}`),
      getSessionModel: state => state.model,
      setSessionModel() {
        throw new Error('must not project matching state')
      },
    })

    handleModel({
      model: 'custom-model',
      updateState(updater) {
        currentState = updater(currentState)
      },
    })

    expect(currentState).toBe(initial)
    expect(trace).toEqual(['override:custom-model'])
  })

  test('does not project state when the concrete override rejects', () => {
    const overrideError = new Error('override failed')
    let updated = false
    const handleModel = createInteractiveRemoteControlModelHandler({
      setModelOverride() {
        throw overrideError
      },
      getSessionModel: () => null,
      setSessionModel: state => state,
    })

    expect(() =>
      handleModel({
        model: 'custom-model',
        updateState() {
          updated = true
        },
      }),
    ).toThrow(overrideError)
    expect(updated).toBeFalse()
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
