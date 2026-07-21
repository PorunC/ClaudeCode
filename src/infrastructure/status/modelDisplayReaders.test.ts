import { expect, test } from 'bun:test'
import { isClaudeAISubscriber } from '../../utils/auth.js'
import {
  getClaudeAiUserDefaultModelDescription,
  modelDisplayString,
} from '../../utils/model/model.js'
import { modelDisplayReaders } from './modelDisplayReaders.js'

test('adapts legacy model display readers behind Infrastructure', async () => {
  expect(modelDisplayReaders.getModelDisplayString).toBe(modelDisplayString)
  expect(modelDisplayReaders.isClaudeAISubscriber).toBe(
    isClaudeAISubscriber,
  )
  expect(
    modelDisplayReaders.getClaudeAiUserDefaultModelDescription,
  ).toBe(getClaudeAiUserDefaultModelDescription)

  const source = await Bun.file(
    new URL('./modelDisplayReaders.ts', import.meta.url),
  ).text()
  expect(source).toContain('/utils/auth.js')
  expect(source).toContain('/utils/model/model.js')
  expect(source).not.toContain('/presentation/')
  expect(source).not.toContain('/bootstrap/')
})
