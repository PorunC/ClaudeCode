import { expect, test } from 'bun:test'
import { createGenerateSdkSessionTitleUseCase } from './sdkSessionTitle.js'

test('SDK session title composition forwards its bound runtime ports', async () => {
  const events: unknown[] = []
  const signal = new AbortController().signal
  const generateTitle = createGenerateSdkSessionTitleUseCase({
    generateTitle: async (description, receivedSignal) => {
      events.push(['generate', description, receivedSignal])
      return 'Composed title'
    },
    persistTitle: title => events.push(['persist', title]),
    reportPersistenceFailure: error => events.push(['report', error]),
  })

  await expect(
    generateTitle({
      description: 'Composition input',
      signal,
      persist: true,
    }),
  ).resolves.toBe('Composed title')
  expect(events).toEqual([
    ['generate', 'Composition input', signal],
    ['persist', 'Composed title'],
  ])
})

test('main injects title generation without concrete CLI persistence imports', async () => {
  const [printSource, mainSource] = await Promise.all([
    Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
    Bun.file(new URL('../main.tsx', import.meta.url)).text(),
  ])

  expect(printSource).not.toContain('saveAiGeneratedTitle')
  expect(printSource).not.toContain(
    "from 'src/utils/sessionTitle.js'",
  )
  expect(printSource).toContain(
    'generateSessionTitle: options.generateSessionTitle',
  )
  expect(printSource).toContain('void generateSessionTitleControl(')
  expect(mainSource).toContain(
    "await import('src/bootstrap/sdkSessionTitle.js')",
  )
  expect(mainSource).toContain(
    'generateSessionTitle: generateSdkSessionTitle',
  )
})
