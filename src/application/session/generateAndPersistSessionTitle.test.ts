import { describe, expect, test } from 'bun:test'
import {
  generateAndPersistSessionTitle,
  type GenerateAndPersistSessionTitleDependencies,
} from './generateAndPersistSessionTitle.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<GenerateAndPersistSessionTitleDependencies> = {},
): GenerateAndPersistSessionTitleDependencies {
  return {
    generateTitle: async (description, signal) => {
      events.push(['generate', description, signal])
      return 'Generated title'
    },
    persistTitle: title => events.push(['persist', title]),
    reportPersistenceFailure: error => events.push(['report', error]),
    ...overrides,
  }
}

describe('generated session title application flow', () => {
  test('generates and persists a requested title in order', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal

    await expect(
      generateAndPersistSessionTitle(createDependencies(events), {
        description: 'Describe this work',
        signal,
        persist: true,
      }),
    ).resolves.toBe('Generated title')
    expect(events).toEqual([
      ['generate', 'Describe this work', signal],
      ['persist', 'Generated title'],
    ])
  })

  test('returns a generated title without persistence when disabled', async () => {
    const events: unknown[] = []

    await expect(
      generateAndPersistSessionTitle(createDependencies(events), {
        description: 'Preview this title',
        signal: new AbortController().signal,
        persist: false,
      }),
    ).resolves.toBe('Generated title')
    expect(events.map(event => (event as unknown[])[0])).toEqual(['generate'])
  })

  test('does not persist a missing generated title', async () => {
    const events: unknown[] = []

    await expect(
      generateAndPersistSessionTitle(
        createDependencies(events, {
          generateTitle: async () => null,
        }),
        {
          description: 'No title available',
          signal: new AbortController().signal,
          persist: true,
        },
      ),
    ).resolves.toBeNull()
    expect(events).toEqual([])
  })

  test('reports a persistence failure and still returns the title', async () => {
    const events: unknown[] = []
    const failure = new Error('write failed')

    await expect(
      generateAndPersistSessionTitle(
        createDependencies(events, {
          persistTitle: title => {
            events.push(['persist', title])
            throw failure
          },
        }),
        {
          description: 'Persist this title',
          signal: new AbortController().signal,
          persist: true,
        },
      ),
    ).resolves.toBe('Generated title')
    expect(events.map(event => (event as unknown[])[0])).toEqual([
      'generate',
      'persist',
      'report',
    ])
    expect(events.at(-1)).toEqual(['report', failure])
  })

  test('leaves unexpected generation failures visible to the caller', async () => {
    const events: unknown[] = []
    const failure = new Error('generation failed')

    await expect(
      generateAndPersistSessionTitle(
        createDependencies(events, {
          generateTitle: async () => {
            throw failure
          },
        }),
        {
          description: 'Generate this title',
          signal: new AbortController().signal,
          persist: true,
        },
      ),
    ).rejects.toBe(failure)
    expect(events).toEqual([])
  })
})
