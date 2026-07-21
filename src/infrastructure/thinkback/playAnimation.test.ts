import { describe, expect, test } from 'bun:test'
import { join } from 'path'
import {
  createPlayThinkbackAnimation,
  resolveThinkbackSkillDirectory,
  type ThinkbackAnimationDependencies,
} from './playAnimation.js'

function enoent(message: string): Error {
  return Object.assign(new Error(message), { code: 'ENOENT' })
}

function createDependencies(
  events: unknown[],
  overrides: Partial<ThinkbackAnimationDependencies> = {},
): ThinkbackAnimationDependencies {
  return {
    readFile: async path => {
      events.push(['read', path])
    },
    getTerminalInstance: () => {
      events.push(['terminal'])
      return {
        enterAlternateScreen: () => events.push(['enter']),
        exitAlternateScreen: () => events.push(['exit']),
      }
    },
    runPlayer: async (playerPath, skillDirectory) => {
      events.push(['run', playerPath, skillDirectory])
    },
    pathExists: async path => {
      events.push(['exists', path])
      return true
    },
    openHtml: path => {
      events.push(['open', path])
    },
    logError: error => {
      events.push(['error', error])
    },
    ...overrides,
  }
}

describe('thinkback animation infrastructure', () => {
  test('resolves the restored skill directory layout', () => {
    expect(resolveThinkbackSkillDirectory('/plugins/thinkback')).toBe(
      join('/plugins/thinkback', 'skills', 'thinkback'),
    )
  })

  test('returns the established missing animation and player messages', async () => {
    const dataEvents: unknown[] = []
    const missingData = enoent('missing data')
    const playMissingData = createPlayThinkbackAnimation(
      createDependencies(dataEvents, {
        readFile: async path => {
          dataEvents.push(['read', path])
          throw missingData
        },
      }),
    )
    await expect(playMissingData('/skill')).resolves.toEqual({
      success: false,
      message: 'No animation found. Run /think-back first to generate one.',
    })
    expect(dataEvents).toEqual([
      ['read', join('/skill', 'year_in_review.js')],
    ])

    const playerEvents: unknown[] = []
    let reads = 0
    const playMissingPlayer = createPlayThinkbackAnimation(
      createDependencies(playerEvents, {
        readFile: async path => {
          playerEvents.push(['read', path])
          reads += 1
          if (reads === 2) throw enoent('missing player')
        },
      }),
    )
    await expect(playMissingPlayer('/skill')).resolves.toEqual({
      success: false,
      message:
        'Player script not found. The player.js file is missing from the thinkback skill.',
    })
  })

  test('logs non-ENOENT file failures and preserves their messages', async () => {
    const events: unknown[] = []
    const accessError = new Error('permission denied')
    const play = createPlayThinkbackAnimation(
      createDependencies(events, {
        readFile: async () => {
          throw accessError
        },
      }),
    )

    await expect(play('/skill')).resolves.toEqual({
      success: false,
      message: 'Could not access animation data: permission denied',
    })
    expect(events).toEqual([['error', accessError]])
  })

  test('returns before terminal takeover when no Ink instance exists', async () => {
    const events: unknown[] = []
    const play = createPlayThinkbackAnimation(
      createDependencies(events, {
        getTerminalInstance: () => {
          events.push(['terminal'])
          return undefined
        },
      }),
    )

    await expect(play('/skill')).resolves.toEqual({
      success: false,
      message: 'Failed to access terminal instance',
    })
    expect(events).toEqual([
      ['read', join('/skill', 'year_in_review.js')],
      ['read', join('/skill', 'player.js')],
      ['terminal'],
    ])
  })

  test('exits alternate screen and opens HTML after interrupted playback', async () => {
    const events: unknown[] = []
    const play = createPlayThinkbackAnimation(
      createDependencies(events, {
        runPlayer: async (playerPath, skillDirectory) => {
          events.push(['run', playerPath, skillDirectory])
          throw new Error('interrupted')
        },
      }),
    )

    await expect(play('/skill')).resolves.toEqual({
      success: true,
      message: 'Year in review animation complete!',
    })
    expect(events).toEqual([
      ['read', join('/skill', 'year_in_review.js')],
      ['read', join('/skill', 'player.js')],
      ['terminal'],
      ['enter'],
      ['run', join('/skill', 'player.js'), '/skill'],
      ['exit'],
      ['exists', join('/skill', 'year_in_review.html')],
      ['open', join('/skill', 'year_in_review.html')],
    ])
  })

  test('does not open an absent HTML result', async () => {
    const events: unknown[] = []
    const play = createPlayThinkbackAnimation(
      createDependencies(events, {
        pathExists: async path => {
          events.push(['exists', path])
          return false
        },
      }),
    )

    await expect(play('/skill')).resolves.toMatchObject({ success: true })
    expect(events.some(event => Array.isArray(event) && event[0] === 'open')).toBe(
      false,
    )
  })
})
