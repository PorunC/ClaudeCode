import { expect, test } from 'bun:test'
import { createShowInvalidConfigDialog } from './invalidConfigRecovery.js'

test('composes prompt input, recovery ordering, and the established exit code', async () => {
  const events: string[] = []
  const defaultConfig = { enabled: true }
  const showDialog = createShowInvalidConfigDialog({
    prompt: async props => {
      events.push(`prompt:${props.filePath}:${props.errorDescription}`)
      props.onDecision('reset', {
        close: () => events.push('close'),
      })
    },
    resetConfig: (filePath, value) => {
      expect(value).toBe(defaultConfig)
      events.push(`reset:${filePath}`)
    },
    exit: code => events.push(`exit:${code}`),
  })

  await showDialog({
    error: {
      filePath: '/config.json',
      message: 'invalid JSON',
      defaultConfig,
    },
  })

  expect(events).toEqual([
    'prompt:/config.json:invalid JSON',
    'reset:/config.json',
    'close',
    'exit:0',
  ])
})

test('keeps file and process APIs outside the presentation implementation', async () => {
  const [facadeSource, presentationSource, bootstrapSource] =
    await Promise.all([
      Bun.file(
        new URL('../components/InvalidConfigDialog.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL(
          '../presentation/config/InvalidConfigDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./invalidConfigRecovery.ts', import.meta.url)).text(),
    ])

  expect(facadeSource).toContain("from '../bootstrap/invalidConfigRecovery.js'")
  expect(presentationSource).not.toContain('writeFileSync_DEPRECATED')
  expect(presentationSource).not.toContain('jsonStringify')
  expect(presentationSource).not.toContain('process.exit')
  expect(bootstrapSource).toContain('createInvalidConfigRecoveryUseCase')
  expect(bootstrapSource).toContain('resetInvalidConfigFile')
  expect(bootstrapSource).toContain('process.exit')
})
