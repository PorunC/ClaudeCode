import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  collectRecentAssistantTexts as facadeCollectRecentAssistantTexts,
  fileExtension as facadeFileExtension,
} from '../commands/copy/copy.js'
import {
  collectRecentAssistantTexts,
  fileExtension,
} from '../domain/conversation/copyContent.js'

const commandFacadePath = new URL(
  '../commands/copy/copy.tsx',
  import.meta.url,
)
const presentationPath = new URL(
  '../presentation/commands/copy.tsx',
  import.meta.url,
)

test('copy command preserves exports and keeps IO in composition', () => {
  const facade = readFileSync(commandFacadePath, 'utf8')
  const presentation = readFileSync(presentationPath, 'utf8')

  expect(facadeCollectRecentAssistantTexts).toBe(
    collectRecentAssistantTexts,
  )
  expect(facadeFileExtension).toBe(fileExtension)
  expect(facade).toContain('/bootstrap/copyCommand.js')
  expect(facade).toContain('/presentation/commands/copy.js')
  expect(facade).not.toContain("from 'fs")
  expect(facade).not.toContain('process.')

  expect(presentation).not.toContain("from 'fs")
  expect(presentation).not.toContain('setClipboard')
  expect(presentation).not.toContain('getGlobalConfig')
  expect(presentation).not.toContain('logEvent')
})
