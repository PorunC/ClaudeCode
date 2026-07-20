import { describe, expect, test } from 'bun:test'
import type { Message, NormalizedMessage } from '../../types/message.js'
import {
  buildMessageLookups,
  buildSubagentLookups,
  EMPTY_LOOKUPS,
  EMPTY_STRING_SET,
  getProgressMessagesFromLookup,
  getSiblingToolUseIDs,
  getSiblingToolUseIDsFromLookup,
  getToolResultIDs,
  getToolUseID,
  getToolUseIDs,
  hasUnresolvedHooks,
  hasUnresolvedHooksFromLookup,
} from './messageLookups.js'

const toolUseMessage = {
  type: 'assistant',
  message: {
    id: 'assistant-1',
    content: [
      { type: 'tool_use', id: 'tool-1', name: 'Read', input: {} },
      { type: 'tool_use', id: 'tool-2', name: 'Grep', input: {} },
    ],
  },
} as unknown as NormalizedMessage

const toolResultMessage = {
  type: 'user',
  message: {
    content: [
      { type: 'tool_result', tool_use_id: 'tool-1', is_error: true },
    ],
  },
} as unknown as NormalizedMessage

const progressMessage = {
  type: 'progress',
  toolUseID: 'tool-1',
  parentToolUseID: 'tool-1',
  data: { type: 'hook_progress', hookEvent: 'PostToolUse' },
} as unknown as NormalizedMessage

const resolvedHookMessage = {
  type: 'attachment',
  attachment: {
    type: 'hook_success',
    toolUseID: 'tool-1',
    hookEvent: 'PostToolUse',
    hookName: 'verify',
  },
} as unknown as NormalizedMessage

describe('message presentation lookups', () => {
  test('indexes tool relationships, progress, hooks, results, and orphans', () => {
    const orphanedServerTool = {
      type: 'assistant',
      message: {
        id: 'assistant-2',
        content: [{ type: 'server_tool_use', id: 'server-1' }],
      },
    } as unknown as NormalizedMessage
    const duplicateResolvedHook = {
      ...resolvedHookMessage,
      attachment: {
        ...(resolvedHookMessage as never as { attachment: object }).attachment,
        type: 'hook_additional_context',
      },
    } as unknown as NormalizedMessage
    const normalizedMessages = [
      toolUseMessage,
      progressMessage,
      progressMessage,
      resolvedHookMessage,
      duplicateResolvedHook,
      toolResultMessage,
      orphanedServerTool,
    ]
    const messages = [
      toolUseMessage,
      orphanedServerTool,
      toolResultMessage,
    ] as unknown as Message[]

    const lookups = buildMessageLookups(normalizedMessages, messages)

    expect(lookups.normalizedMessageCount).toBe(7)
    expect([...lookups.siblingToolUseIDs.get('tool-1')!]).toEqual([
      'tool-1',
      'tool-2',
    ])
    expect(lookups.toolUseByToolUseID.get('tool-2')?.name).toBe('Grep')
    expect(lookups.progressMessagesByToolUseID.get('tool-1')).toHaveLength(2)
    expect(lookups.inProgressHookCounts.get('tool-1')?.get('PostToolUse')).toBe(
      2,
    )
    expect(lookups.resolvedHookCounts.get('tool-1')?.get('PostToolUse')).toBe(1)
    expect(lookups.toolResultByToolUseID.get('tool-1')).toBe(toolResultMessage)
    expect(lookups.resolvedToolUseIDs).toEqual(
      new Set(['tool-1', 'server-1']),
    )
    expect(lookups.erroredToolUseIDs).toEqual(
      new Set(['tool-1', 'server-1']),
    )
    expect(
      hasUnresolvedHooksFromLookup('tool-1', 'PostToolUse', lookups),
    ).toBe(true)
    expect(
      hasUnresolvedHooks(
        normalizedMessages,
        'tool-1',
        'PostToolUse',
      ),
    ).toBe(true)
  })

  test('projects tool IDs and exposes O(1) lookup accessors', () => {
    const lookups = buildMessageLookups(
      [toolUseMessage, progressMessage, toolResultMessage],
      [toolUseMessage] as unknown as Message[],
    )

    expect(getToolUseID(toolUseMessage)).toBe('tool-1')
    expect(getToolUseID(toolResultMessage)).toBe('tool-1')
    expect(getToolUseID(progressMessage)).toBe('tool-1')
    expect(getToolUseID(resolvedHookMessage)).toBe('tool-1')
    expect(
      getToolUseID({
        type: 'system',
        subtype: 'informational',
        toolUseID: 'tool-system',
      } as unknown as NormalizedMessage),
    ).toBe('tool-system')
    expect(getToolUseIDs([toolUseMessage])).toEqual(new Set(['tool-1']))
    expect(getToolResultIDs([toolResultMessage])).toEqual({ 'tool-1': true })
    expect(
      getSiblingToolUseIDs(
        toolUseMessage,
        [toolUseMessage] as unknown as Message[],
      ),
    ).toEqual(new Set(['tool-1', 'tool-2']))
    expect(getSiblingToolUseIDsFromLookup(toolUseMessage, lookups)).toEqual(
      new Set(['tool-1', 'tool-2']),
    )
    expect(getProgressMessagesFromLookup(toolUseMessage, lookups)).toEqual([
      progressMessage,
    ])
    expect(
      getSiblingToolUseIDsFromLookup(
        { type: 'system', subtype: 'api_error' } as NormalizedMessage,
        lookups,
      ),
    ).toBe(EMPTY_STRING_SET)
  })

  test('builds subagent state and preserves legacy facade identities', async () => {
    const pending = buildSubagentLookups([
      { message: toolUseMessage as never },
    ])
    expect(pending.inProgressToolUseIDs).toEqual(
      new Set(['tool-1', 'tool-2']),
    )
    expect(pending.lookups.toolUseByToolUseID.size).toBe(2)
    expect(EMPTY_LOOKUPS.normalizedMessageCount).toBe(0)

    const legacy = await import('../../utils/messages.js')
    expect(legacy.buildMessageLookups).toBe(buildMessageLookups)
    expect(legacy.buildSubagentLookups).toBe(buildSubagentLookups)
    expect(legacy.EMPTY_LOOKUPS).toBe(EMPTY_LOOKUPS)
    expect(legacy.EMPTY_STRING_SET).toBe(EMPTY_STRING_SET)
    expect(legacy.getProgressMessagesFromLookup).toBe(
      getProgressMessagesFromLookup,
    )
    expect(legacy.getSiblingToolUseIDs).toBe(getSiblingToolUseIDs)
    expect(legacy.getSiblingToolUseIDsFromLookup).toBe(
      getSiblingToolUseIDsFromLookup,
    )
    expect(legacy.getToolResultIDs).toBe(getToolResultIDs)
    expect(legacy.getToolUseID).toBe(getToolUseID)
    expect(legacy.getToolUseIDs).toBe(getToolUseIDs)
    expect(legacy.hasUnresolvedHooks).toBe(hasUnresolvedHooks)
    expect(legacy.hasUnresolvedHooksFromLookup).toBe(
      hasUnresolvedHooksFromLookup,
    )

    const source = await Bun.file(
      new URL('./messageLookups.ts', import.meta.url),
    ).text()
    expect(source).not.toContain('@anthropic-ai/sdk')
  })
})
