import { describe, expect, test } from 'bun:test'
import type { ToolUseContext } from '../../Tool.js'
import type {
  ChangeSessionColorResult,
  ChangeSessionColorUseCase,
} from '../../application/session/changeSessionColor.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'
import { runColorCommand } from './color.js'

type ColorCommandContext = ToolUseContext & LocalJSXCommandContext

function createOnDone(events: string[]): LocalJSXCommandOnDone {
  return (message, options) => {
    events.push(`done:${message}:${options?.display}`)
  }
}

function createContext(events: string[]): ColorCommandContext {
  return {
    setAppState: update => {
      const next = update({
        standaloneAgentContext: { name: 'agent', color: 'red' },
      } as never)
      events.push(
        `state:${next.standaloneAgentContext?.name}:${next.standaloneAgentContext?.color ?? 'default'}`,
      )
    },
  } as unknown as ColorCommandContext
}

function useCaseReturning(
  result: ChangeSessionColorResult,
  events: string[],
): ChangeSessionColorUseCase {
  return async input => {
    events.push(`input:${input}`)
    return result
  }
}

describe('color command presentation', () => {
  test('preserves teammate, missing, and invalid output', async () => {
    const scenarios: Array<[ChangeSessionColorResult, string, string]> = [
      [
        { kind: 'forbidden-for-teammate' },
        'red',
        'Cannot set color: This session is a swarm teammate. Teammate colors are assigned by the team leader.',
      ],
      [
        { kind: 'missing-color' },
        '',
        'Please provide a color. Available colors: red, blue, green, yellow, purple, orange, pink, cyan, default',
      ],
      [
        { kind: 'invalid-color', color: 'mauve' },
        'mauve',
        'Invalid color "mauve". Available colors: red, blue, green, yellow, purple, orange, pink, cyan, default',
      ],
    ]

    for (const [result, input, output] of scenarios) {
      const events: string[] = []
      await runColorCommand(
        useCaseReturning(result, events),
        createOnDone(events),
        createContext(events),
        input,
      )
      expect(events).toEqual([
        `input:${input}`,
        `done:${output}:system`,
      ])
    }
  })

  test('updates AppState before reporting a reset', async () => {
    const events: string[] = []

    await runColorCommand(
      useCaseReturning({ kind: 'reset' }, events),
      createOnDone(events),
      createContext(events),
      'default',
    )
    expect(events).toEqual([
      'input:default',
      'state:agent:default',
      'done:Session color reset to default:system',
    ])
  })

  test('updates AppState before reporting a selected color', async () => {
    const events: string[] = []

    await runColorCommand(
      useCaseReturning({ kind: 'changed', color: 'cyan' }, events),
      createOnDone(events),
      createContext(events),
      'cyan',
    )
    expect(events).toEqual([
      'input:cyan',
      'state:agent:cyan',
      'done:Session color set to: cyan:system',
    ])
  })
})
