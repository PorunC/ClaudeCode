import { describe, expect, test } from 'bun:test'
import {
  analyzeToolResultPairing,
  createSyntheticToolResultBlock,
  filterIncompleteToolCalls,
  formatStrictToolResultPairingError,
  formatToolResultPairingRepairError,
  SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
} from './toolResultPairing.js'
import type { Message } from '../../types/message.js'

describe('tool result pairing rules', () => {
  test('classifies missing, orphaned, and duplicate result IDs in order', () => {
    expect(
      analyzeToolResultPairing(['use-a', 'use-b'], [
        'use-b',
        'orphan',
        'orphan',
      ]),
    ).toEqual({
      missingIds: ['use-a'],
      orphanedIds: ['orphan'],
      hasDuplicateToolResults: true,
    })
  })

  test('builds the established synthetic result block', () => {
    expect(createSyntheticToolResultBlock('use-a')).toEqual({
      type: 'tool_result',
      tool_use_id: 'use-a',
      content: SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
      is_error: true,
    })
  })

  test('removes an assistant envelope when any tool call lacks a result', () => {
    const completeAssistant = {
      type: 'assistant',
      message: {
        content: [
          { type: 'text', text: 'working' },
          { type: 'tool_use', id: 'complete', name: 'Read', input: {} },
        ],
      },
    } as Message
    const mixedAssistant = {
      type: 'assistant',
      message: {
        content: [
          { type: 'tool_use', id: 'complete', name: 'Read', input: {} },
          { type: 'tool_use', id: 'missing', name: 'Read', input: {} },
        ],
      },
    } as Message
    const result = {
      type: 'user',
      message: {
        content: [
          { type: 'tool_result', tool_use_id: 'complete', content: 'ok' },
        ],
      },
    } as Message

    expect(
      filterIncompleteToolCalls([
        completeAssistant,
        mixedAssistant,
        result,
      ]),
    ).toEqual([completeAssistant, result])
  })

  test('matches results across the full history and preserves other messages', () => {
    const result = {
      type: 'user',
      message: {
        content: [{ type: 'tool_result', tool_use_id: 'later-use' }],
      },
    } as Message
    const assistant = {
      type: 'assistant',
      message: {
        content: [
          { type: 'tool_use', id: 'later-use', name: 'Bash', input: {} },
        ],
      },
    } as Message
    const progress = { type: 'progress', uuid: 'progress-1' } as Message

    expect(
      filterIncompleteToolCalls([result, assistant, progress]),
    ).toEqual([result, assistant, progress])
  })

  test('preserves strict and repair diagnostic text', () => {
    const structure = ['[0] assistant(id=m1, tool_uses=[use-a])']

    expect(formatStrictToolResultPairingError(structure)).toBe(
      'ensureToolResultPairing: tool_use/tool_result pairing mismatch detected (strict mode). ' +
        'Refusing to repair — would inject synthetic placeholders into model context. ' +
        'Message structure: [0] assistant(id=m1, tool_uses=[use-a]). See inc-4977.',
    )
    expect(formatToolResultPairingRepairError(1, 2, structure)).toBe(
      'ensureToolResultPairing: repaired missing tool_result blocks (1 -> 2 messages). ' +
        'Message structure: [0] assistant(id=m1, tool_uses=[use-a])',
    )
  })

  test('preserves the legacy placeholder facade', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.SYNTHETIC_TOOL_RESULT_PLACEHOLDER).toBe(
      SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
    )
  })
})
