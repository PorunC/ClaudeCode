import { describe, expect, test } from 'bun:test'
import { createInvalidConfigRecoveryUseCase } from './recoverInvalidConfig.js'

function createRecovery(events: string[]) {
  return createInvalidConfigRecoveryUseCase({
    resetConfig: (filePath, defaultConfig) => {
      events.push(`reset:${filePath}:${JSON.stringify(defaultConfig)}`)
    },
    exit: code => {
      events.push(`exit:${code}`)
    },
  })
}

describe('invalid config recovery application flow', () => {
  test('closes the prompt and exits with failure when reset is declined', () => {
    const events: string[] = []
    const recover = createRecovery(events)

    recover(
      { filePath: '/config.json', defaultConfig: { enabled: true } },
      'exit',
      { close: () => events.push('close') },
    )

    expect(events).toEqual(['close', 'exit:1'])
  })

  test('writes defaults before closing and preserves the successful exit code', () => {
    const events: string[] = []
    const recover = createRecovery(events)

    recover(
      { filePath: '/config.json', defaultConfig: { enabled: true } },
      'reset',
      { close: () => events.push('close') },
    )

    expect(events).toEqual([
      'reset:/config.json:{"enabled":true}',
      'close',
      'exit:0',
    ])
  })

  test('keeps the prompt open and does not exit when the reset write fails', () => {
    const events: string[] = []
    const failure = new Error('write failed')
    const recover = createInvalidConfigRecoveryUseCase({
      resetConfig: () => {
        events.push('reset')
        throw failure
      },
      exit: code => events.push(`exit:${code}`),
    })

    expect(() =>
      recover(
        { filePath: '/config.json', defaultConfig: {} },
        'reset',
        { close: () => events.push('close') },
      ),
    ).toThrow(failure)
    expect(events).toEqual(['reset'])
  })
})
