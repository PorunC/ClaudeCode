import { describe, expect, test } from 'bun:test'
import {
  getUnifiedTaskAttachments,
  type UnifiedTaskAttachmentDependencies,
} from './unifiedTaskAttachments.js'

type State = { revision: number }
type SetState = (updater: (state: State) => State) => void

function dependencies(
  overrides: Partial<UnifiedTaskAttachmentDependencies<State, SetState>> = {},
): UnifiedTaskAttachmentDependencies<State, SetState> {
  return {
    generateTaskAttachments: async () => ({
      attachments: [],
      updatedTaskOffsets: {},
      evictedTaskIds: [],
    }),
    applyTaskOffsetsAndEvictions: () => {},
    getTaskOutputPath: taskId => `/tmp/${taskId}.output`,
    ...overrides,
  }
}

describe('unified task attachment application flow', () => {
  test('applies state patches before projecting task status attachments', async () => {
    const events: string[] = []
    const source = {
      taskId: 'task-1',
      taskType: 'local_agent' as const,
      status: 'running' as const,
      description: 'review',
      deltaSummary: 'halfway',
    }
    const result = await getUnifiedTaskAttachments(
      { revision: 4 },
      () => {},
      dependencies({
        generateTaskAttachments: async state => {
          events.push(`generate:${state.revision}`)
          return {
            attachments: [source],
            updatedTaskOffsets: { 'task-1': 12 },
            evictedTaskIds: ['task-2'],
          }
        },
        applyTaskOffsetsAndEvictions: (_setState, offsets, evicted) => {
          events.push(`apply:${offsets['task-1']}:${evicted.join(',')}`)
        },
        getTaskOutputPath: taskId => {
          events.push(`path:${taskId}`)
          return `/tmp/${taskId}.output`
        },
      }),
    )

    expect(result).toEqual([
      {
        type: 'task_status',
        taskId: 'task-1',
        taskType: 'local_agent',
        status: 'running',
        description: 'review',
        deltaSummary: 'halfway',
        outputFilePath: '/tmp/task-1.output',
      },
    ])
    expect(events).toEqual(['generate:4', 'apply:12:task-2', 'path:task-1'])
  })

  test('preserves the framework empty fast path and still applies its result', async () => {
    let applied = false
    const result = await getUnifiedTaskAttachments(
      { revision: 1 },
      () => {},
      dependencies({
        applyTaskOffsetsAndEvictions: () => {
          applied = true
        },
      }),
    )

    expect(result).toEqual([])
    expect(applied).toBe(true)
  })
})
