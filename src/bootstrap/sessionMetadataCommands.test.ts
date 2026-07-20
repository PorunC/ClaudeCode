import { expect, test } from 'bun:test'
import { call as colorCommand } from '../commands/color/color.js'
import { call as tagCommand } from '../commands/tag/tag.js'

test('session metadata command facades preserve arity and layer boundaries', async () => {
  expect(colorCommand.length).toBe(3)
  expect(tagCommand.length).toBe(3)

  const [colorFacade, tagFacade, colorPresentation, tagPresentation] =
    await Promise.all([
      Bun.file(
        new URL('../commands/color/color.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('../commands/tag/tag.tsx', import.meta.url)).text(),
      Bun.file(
        new URL('../presentation/commands/color.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../presentation/commands/tag.tsx', import.meta.url),
      ).text(),
    ])

  expect(colorFacade).not.toContain('sessionStorage')
  expect(tagFacade).not.toContain('sessionStorage')
  expect(colorFacade).toContain('/bootstrap/sessionColorCommand.js')
  expect(colorFacade).not.toContain('sessionTagCommand')
  expect(tagFacade).toContain('/bootstrap/sessionTagCommand.js')
  expect(tagFacade).not.toContain('sessionColorCommand')
  expect(colorPresentation).not.toContain('sessionStorage')
  expect(tagPresentation).not.toContain('sessionStorage')
  expect(colorPresentation).not.toContain('/bootstrap/')
  expect(tagPresentation).not.toContain('/bootstrap/')
  expect(colorPresentation).toContain('/application/session/')
  expect(tagPresentation).toContain('/application/session/')
})
