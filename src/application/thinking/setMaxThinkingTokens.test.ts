import { describe, expect, test } from 'bun:test'
import { createSetMaxThinkingTokensUseCase } from './setMaxThinkingTokens.js'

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
