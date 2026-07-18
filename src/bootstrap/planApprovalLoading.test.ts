import { describe, expect, test } from 'bun:test'
import { createPlanApprovalLoader } from './planApprovalLoading.js'

describe('plan approval loading composition', () => {
  test('selects file-backed loading by tool name', () => {
    const events: string[] = []
    const loader = createPlanApprovalLoader({
      fileBackedToolName: 'ExitPlanModeV2',
      reader: {
        getPlanFilePath: () => {
          events.push('path')
          return '/plan.md'
        },
        readPlan: () => {
          events.push('read')
          return 'stored'
        },
      },
    })

    expect(
      loader.loadView({
        toolName: 'ExitPlanModeV2',
        submittedPlan: 'injected',
      }),
    ).toEqual({
      isFileBacked: true,
      inputPlan: undefined,
      planFilePath: '/plan.md',
      isEmpty: false,
    })
    expect(events).toEqual(['path', 'read'])
  })

  test('keeps inline mode and lazy initialization on the same reader', () => {
    const events: string[] = []
    const loader = createPlanApprovalLoader({
      fileBackedToolName: 'ExitPlanModeV2',
      reader: {
        getPlanFilePath: () => {
          events.push('path')
          return '/plan.md'
        },
        readPlan: () => {
          events.push('read')
          return 'stored'
        },
      },
    })

    expect(
      loader.loadView({
        toolName: 'ExitPlanModeV1',
        submittedPlan: '',
      }),
    ).toEqual({
      isFileBacked: false,
      inputPlan: '',
      planFilePath: undefined,
      isEmpty: true,
    })
    expect(events).toEqual([])
    expect(
      loader.loadInitialContent({
        inputPlan: '',
        missingPlanContent: 'missing',
      }),
    ).toBe('stored')
    expect(events).toEqual(['read'])
  })
})
