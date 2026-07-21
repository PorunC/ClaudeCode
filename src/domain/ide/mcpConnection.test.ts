import { describe, expect, test } from 'bun:test'
import {
  getConnectedIdeClient,
  hasAccessToIDEExtensionDiffFeature,
} from './mcpConnection.js'

type Connection = {
  name: string
  type: 'connected' | 'failed'
  marker: number
}

describe('IDE MCP connection rules', () => {
  test('recognizes only connected clients named ide', () => {
    expect(
      hasAccessToIDEExtensionDiffFeature([
        { name: 'ide', type: 'failed' },
        { name: 'other', type: 'connected' },
      ]),
    ).toBe(false)
    expect(
      hasAccessToIDEExtensionDiffFeature([
        { name: 'ide', type: 'connected' },
      ]),
    ).toBe(true)
  })

  test('returns the first connected IDE with its concrete type', () => {
    const expected: Connection = {
      name: 'ide',
      type: 'connected',
      marker: 2,
    }
    const clients: Connection[] = [
      { name: 'ide', type: 'failed', marker: 1 },
      expected,
      { name: 'ide', type: 'connected', marker: 3 },
    ]

    expect(getConnectedIdeClient(clients)).toBe(expected)
    expect(getConnectedIdeClient(undefined)).toBeUndefined()
    expect(
      getConnectedIdeClient([
        { name: 'other', type: 'connected', marker: 1 },
      ]),
    ).toBeUndefined()
  })
})
