import { describe, expect, test } from 'bun:test'
import { parseToolList } from '../domain/permissions/toolList.js'

describe('permission tool list composition', () => {
  test('preserves the historical permission setup facade identity', async () => {
    const legacy = await import(
      '../utils/permissions/permissionSetup.js'
    )

    expect(legacy.parseToolListFromCLI).toBe(parseToolList)
  })
})
