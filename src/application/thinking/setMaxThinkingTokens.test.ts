import { describe, expect, test } from 'bun:test'
import {
  createInteractiveRemoteControlThinkingHandler,
  createSetMaxThinkingTokensUseCase,
} from './setMaxThinkingTokens.js'

describe('set maximum thinking tokens application flow', () => {
  test('writes each resolved configuration through the injected state port', () => {
    const configs: unknown[] = []
    const setMaxThinkingTokens = createSetMaxThinkingTokensUseCase({
      setThinkingConfig: config => configs.push(config),
    })

    setMaxThinkingTokens(null)
    setMaxThinkingTokens(0)
    setMaxThinkingTokens(4_000)

    expect(configs).toEqual([
      undefined,
      { type: 'disabled' },
      { type: 'enabled', budgetTokens: 4_000 },
    ])
  })

  test('projects interactive token values into boolean AppState semantics', () => {
    type State = { enabled: boolean | undefined; retained: string }
    let currentState: State = { enabled: undefined, retained: 'value' }
    const trace: string[] = []
    const handleThinking =
      createInteractiveRemoteControlThinkingHandler<State>({
        getThinkingEnabled(state) {
          trace.push('thinking:get')
          return state.enabled
        },
        setThinkingEnabled(state, enabled) {
          trace.push(`thinking:set:${enabled}`)
          return { ...state, enabled }
        },
      })

    handleThinking({
      maxTokens: 0,
      updateState(updater) {
        trace.push('state:update')
        currentState = updater(currentState)
      },
    })
    expect(currentState).toEqual({ enabled: true, retained: 'value' })

    handleThinking({
      maxTokens: null,
      updateState(updater) {
        trace.push('state:update')
        currentState = updater(currentState)
      },
    })
    expect(currentState).toEqual({ enabled: false, retained: 'value' })
    expect(trace).toEqual([
      'state:update',
      'thinking:get',
      'thinking:set:true',
      'state:update',
      'thinking:get',
      'thinking:set:false',
    ])
  })

  test('preserves matching interactive state references', () => {
    type State = { enabled: boolean | undefined }
    const initial: State = { enabled: true }
    let currentState = initial
    const handleThinking =
      createInteractiveRemoteControlThinkingHandler<State>({
        getThinkingEnabled: state => state.enabled,
        setThinkingEnabled() {
          throw new Error('must not project matching state')
        },
      })

    handleThinking({
      maxTokens: 0,
      updateState(updater) {
        currentState = updater(currentState)
      },
    })

    expect(currentState).toBe(initial)
  })

  test('depends only on the Domain transition and injected state port', async () => {
    const [source, printSource, bootstrapSource] = await Promise.all([
      Bun.file(new URL('./setMaxThinkingTokens.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../bootstrap/headlessRemoteControl.ts', import.meta.url),
      ).text(),
    ])

    expect(source).toContain('../../domain/thinking/maxThinkingTokens.js')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('utils/thinking')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(printSource.match(/setMaxThinkingTokens\(/g)).toHaveLength(1)
    expect(printSource).toContain('setMaxThinkingTokens,')
    expect(bootstrapSource).toContain(
      'onSetMaxThinkingTokens: dependencies.setMaxThinkingTokens',
    )
    expect(printSource.match(/options\.thinkingConfig =/g)).toHaveLength(1)
  })
})
