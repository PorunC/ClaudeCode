import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { deriveFirstPrompt as facadeDeriveFirstPrompt } from '../commands/branch/branch.js'
import { deriveFirstPrompt } from '../domain/session/conversationBranch.js'

const commandFacadePath = new URL(
  '../commands/branch/branch.ts',
  import.meta.url,
)
const commandDescriptorPath = new URL(
  '../commands/branch/index.ts',
  import.meta.url,
)

test('branch command preserves its facade and composition boundaries', () => {
  const facade = readFileSync(commandFacadePath, 'utf8')
  const descriptor = readFileSync(commandDescriptorPath, 'utf8')

  expect(facadeDeriveFirstPrompt).toBe(deriveFirstPrompt)
  expect(facade).toContain('/bootstrap/branchCommand.js')
  expect(facade).toContain('/presentation/commands/branch.js')
  expect(facade).not.toContain("from 'fs")
  expect(facade).not.toContain("from 'crypto")

  expect(descriptor).toContain('/bootstrap/branchFeature.js')
  expect(descriptor).not.toContain('bun:bundle')
})
