import { expect, test } from 'bun:test'
import renameCommand from '../../commands/rename/index.js'
import { call } from './rename.js'

test('rename command compatibility preserves its facade and lazy loader', async () => {
  const legacy = await import('../../commands/rename/rename.js')

  expect(legacy.call).toBe(call)
  await expect(renameCommand.load()).resolves.toMatchObject({ call })
})
