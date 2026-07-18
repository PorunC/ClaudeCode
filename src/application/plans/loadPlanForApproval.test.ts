import { describe, expect, test } from 'bun:test'
import {
  loadInitialPlanApprovalContent,
  loadPlanApprovalView,
  type PlanApprovalReader,
} from './loadPlanForApproval.js'

function createReader(
  events: string[],
  storedPlan: string | null = 'stored',
): PlanApprovalReader {
  return {
    getPlanFilePath: () => {
      events.push('path')
      return '/plans/current.md'
    },
    readPlan: () => {
      events.push('read')
      return storedPlan
    },
  }
}

describe('plan approval loading', () => {
  test('loads file path before stored content and ignores injected content', () => {
    const events: string[] = []
    const reader = createReader(events)
    const view = loadPlanApprovalView(reader, {
      fileBacked: true,
      submittedPlan: 'injected',
    })

    expect(view).toEqual({
      inputPlan: undefined,
      planFilePath: '/plans/current.md',
      isEmpty: false,
    })
    expect(
      loadInitialPlanApprovalContent(reader, {
        inputPlan: view.inputPlan,
        missingPlanContent: 'missing',
      }),
    ).toBe('stored')
    expect(events).toEqual(['path', 'read', 'read'])
  })

  test('uses inline content without touching storage, including empty text', () => {
    const contentEvents: string[] = []
    expect(
      loadPlanApprovalView(createReader(contentEvents), {
        fileBacked: false,
        submittedPlan: 'inline',
      }),
    ).toEqual({
      inputPlan: 'inline',
      planFilePath: undefined,
      isEmpty: false,
    })
    expect(contentEvents).toEqual([])

    const emptyEvents: string[] = []
    expect(
      loadPlanApprovalView(createReader(emptyEvents), {
        fileBacked: false,
        submittedPlan: '',
      }).isEmpty,
    ).toBeTrue()
    expect(emptyEvents).toEqual([])
  })

  test('reads storage during render when inline content is absent', () => {
    const events: string[] = []
    expect(
      loadPlanApprovalView(createReader(events, null), {
        fileBacked: false,
        submittedPlan: undefined,
      }),
    ).toEqual({
      inputPlan: undefined,
      planFilePath: undefined,
      isEmpty: true,
    })
    expect(events).toEqual(['read'])
  })

  test('performs the independent initial read only for falsey input', () => {
    const inlineEvents: string[] = []
    expect(
      loadInitialPlanApprovalContent(createReader(inlineEvents), {
        inputPlan: 'inline',
        missingPlanContent: 'missing',
      }),
    ).toBe('inline')
    expect(inlineEvents).toEqual([])

    const emptyEvents: string[] = []
    expect(
      loadInitialPlanApprovalContent(createReader(emptyEvents, 'stored'), {
        inputPlan: '',
        missingPlanContent: 'missing',
      }),
    ).toBe('stored')
    expect(emptyEvents).toEqual(['read'])

    const missingEvents: string[] = []
    expect(
      loadInitialPlanApprovalContent(createReader(missingEvents, null), {
        inputPlan: undefined,
        missingPlanContent: 'missing',
      }),
    ).toBe('missing')
    expect(missingEvents).toEqual(['read'])
  })
})
