import { describe, expect, test } from 'bun:test'
import {
  openKeybindingsConfiguration,
  type OpenKeybindingsConfigurationDependencies,
} from './openKeybindingsConfiguration.js'

function createDependencies(
  events: string[],
  overrides: Partial<OpenKeybindingsConfigurationDependencies> = {},
): OpenKeybindingsConfigurationDependencies {
  return {
    isEnabled: () => {
      events.push('gate')
      return true
    },
    getConfigurationPath: () => {
      events.push('path')
      return '/config/keybindings.json'
    },
    createConfigurationFile: async path => {
      events.push(`create:${path}`)
      return 'created'
    },
    openInEditor: path => {
      events.push(`open:${path}`)
      return {}
    },
    ...overrides,
  }
}

describe('openKeybindingsConfiguration', () => {
  test('stops at the feature gate when customization is disabled', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      isEnabled: () => {
        events.push('gate')
        return false
      },
    })

    expect(await openKeybindingsConfiguration(dependencies)).toEqual({
      kind: 'disabled',
    })
    expect(events).toEqual(['gate'])
  })

  test('creates the configuration before opening it in the editor', async () => {
    const events: string[] = []

    expect(
      await openKeybindingsConfiguration(createDependencies(events)),
    ).toEqual({
      kind: 'opened',
      configurationPath: '/config/keybindings.json',
      creation: 'created',
    })
    expect(events).toEqual([
      'gate',
      'path',
      'create:/config/keybindings.json',
      'open:/config/keybindings.json',
    ])
  })

  test('reports an existing file and an editor error without changing order', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      createConfigurationFile: async path => {
        events.push(`create:${path}`)
        return 'already-exists'
      },
      openInEditor: path => {
        events.push(`open:${path}`)
        return { error: 'editor unavailable' }
      },
    })

    expect(await openKeybindingsConfiguration(dependencies)).toEqual({
      kind: 'opened',
      configurationPath: '/config/keybindings.json',
      creation: 'already-exists',
      editorError: 'editor unavailable',
    })
    expect(events).toEqual([
      'gate',
      'path',
      'create:/config/keybindings.json',
      'open:/config/keybindings.json',
    ])
  })
})
