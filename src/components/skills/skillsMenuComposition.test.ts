import { expect, test } from 'bun:test'
import { getCommandName as getCommandNameFacade } from '../../commands.js'
import { getCommandName } from '../../types/command.js'

test('skills presentation receives commands without importing the registry', async () => {
  const [menuSource, commandSource, descriptorSource] = await Promise.all([
    Bun.file(new URL('./SkillsMenu.tsx', import.meta.url)).text(),
    Bun.file(
      new URL('../../commands/skills/skills.tsx', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../../commands/skills/index.ts', import.meta.url),
    ).text(),
  ])

  expect(getCommandNameFacade).toBe(getCommandName)
  expect(menuSource).toContain("from '../../types/command.js'")
  expect(commandSource).toContain("from '../../types/command.js'")
  expect(descriptorSource).toContain("from '../../types/command.js'")
  expect(menuSource).not.toContain("from '../../commands.js'")
  expect(commandSource).not.toContain("from '../../commands.js'")
  expect(descriptorSource).not.toContain("from '../../commands.js'")
  expect(commandSource).toContain('commands={context.options.commands}')
})
