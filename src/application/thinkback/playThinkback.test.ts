import { describe, expect, test } from 'bun:test'
import {
  createPlayThinkbackUseCase,
  type PlayThinkbackDependencies,
  type ThinkbackInstalledPluginSnapshot,
} from './playThinkback.js'

function createDependencies(
  events: unknown[],
  snapshot: ThinkbackInstalledPluginSnapshot,
  internal = false,
): PlayThinkbackDependencies {
  return {
    loadInstalledPlugins: () => {
      events.push('load')
      return snapshot
    },
    isInternalUser: () => {
      events.push('internal')
      return internal
    },
    marketplaces: {
      internal: 'internal-marketplace',
      official: 'official-marketplace',
    },
    resolveSkillDirectory: installPath => {
      events.push(['resolve', installPath])
      return `${installPath}/skills/thinkback`
    },
    playAnimation: async skillDirectory => {
      events.push(['play', skillDirectory])
      return { success: false, message: 'animation result' }
    },
  }
}

describe('play thinkback application use case', () => {
  test('loads plugins before resolving the external plugin id', async () => {
    const events: unknown[] = []
    const playThinkback = createPlayThinkbackUseCase(
      createDependencies(events, { plugins: {} }),
    )

    await expect(playThinkback()).resolves.toEqual({
      kind: 'not-installed',
    })
    expect(events).toEqual(['load', 'internal'])
  })

  test('preserves the missing first-install-path branch for internal users', async () => {
    const events: unknown[] = []
    const playThinkback = createPlayThinkbackUseCase(
      createDependencies(
        events,
        {
          plugins: {
            'thinkback@internal-marketplace': [{}],
          },
        },
        true,
      ),
    )

    await expect(playThinkback()).resolves.toEqual({
      kind: 'path-missing',
    })
    expect(events).toEqual(['load', 'internal'])
  })

  test('resolves and plays the selected installation in order', async () => {
    const events: unknown[] = []
    const playThinkback = createPlayThinkbackUseCase(
      createDependencies(events, {
        plugins: {
          'thinkback@official-marketplace': [
            { installPath: '/plugins/thinkback' },
          ],
        },
      }),
    )

    await expect(playThinkback()).resolves.toEqual({
      kind: 'played',
      message: 'animation result',
    })
    expect(events).toEqual([
      'load',
      'internal',
      ['resolve', '/plugins/thinkback'],
      ['play', '/plugins/thinkback/skills/thinkback'],
    ])
  })
})
