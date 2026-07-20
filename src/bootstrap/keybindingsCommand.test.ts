import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

const commandFacadePath = new URL(
  '../commands/keybindings/keybindings.ts',
  import.meta.url,
)
const commandDescriptorPath = new URL(
  '../commands/keybindings/index.ts',
  import.meta.url,
)

test('keybindings command keeps IO and feature gates in composition', () => {
  const facade = readFileSync(commandFacadePath, 'utf-8')
  const descriptor = readFileSync(commandDescriptorPath, 'utf-8')

  expect(facade).toContain('/bootstrap/keybindingsCommand.js')
  expect(facade).toContain('/presentation/commands/keybindings.js')
  expect(facade).not.toContain("from 'fs")
  expect(facade).not.toContain('editFileInEditor')

  expect(descriptor).toContain('/bootstrap/keybindingsFeature.js')
  expect(descriptor).not.toContain('/keybindings/loadUserBindings.js')
})
