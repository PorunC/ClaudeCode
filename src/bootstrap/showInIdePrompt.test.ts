import { expect, test } from 'bun:test'
import { showInIdePromptQueries } from './showInIdePrompt.js'

test('composes every show-in-IDE prompt query', () => {
  expect(showInIdePromptQueries).toMatchObject({
    getFileName: expect.any(Function),
    getSymlinkContext: expect.any(Function),
    shouldShowSaveFileHint: expect.any(Function),
  })
})

test('keeps cwd and terminal reads out of the prompt UI', async () => {
  const [componentSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL('../components/ShowInIDEPrompt.tsx', import.meta.url),
    ).text(),
    Bun.file(
      new URL('./showInIdePrompt.ts', import.meta.url),
    ).text(),
  ])

  expect(componentSource).not.toContain("from 'path'")
  expect(componentSource).not.toContain('getCwd')
  expect(componentSource).not.toContain('isSupportedVSCodeTerminal')
  expect(componentSource).toContain('showInIdePromptQueries')

  expect(bootstrapSource).toContain('getCwd')
  expect(bootstrapSource).toContain('isSupportedVSCodeTerminal')
})
