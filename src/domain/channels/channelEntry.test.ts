import { describe, expect, test } from 'bun:test'
import {
  markDevelopmentChannel,
  type ChannelEntry,
} from './channelEntry.js'

describe('channel entry domain model', () => {
  test('marks plugin channels without changing their identity fields', () => {
    const entry: ChannelEntry = {
      kind: 'plugin',
      name: 'slack',
      marketplace: 'official',
    }

    expect(markDevelopmentChannel(entry)).toEqual({
      ...entry,
      dev: true,
    })
    expect(entry.dev).toBeUndefined()
  })

  test('marks server channels and overrides a stale false marker', () => {
    expect(
      markDevelopmentChannel({
        kind: 'server',
        name: 'local-channel',
        dev: false,
      }),
    ).toEqual({
      kind: 'server',
      name: 'local-channel',
      dev: true,
    })
  })
})
