import { describe, expect, test } from 'bun:test'
import {
  getPlanApprovalContextUsedPercent,
  type PlanApprovalContextDependencies,
} from './getPlanApprovalContextUsedPercent.js'

function createDependencies(
  calls: string[],
): PlanApprovalContextDependencies {
  return {
    getMainLoopModel: () => {
      calls.push('mainModel')
      return 'configured-model'
    },
    getRuntimeMainLoopModel: input => {
      calls.push(`runtime:${JSON.stringify(input)}`)
      return 'runtime-model'
    },
    getSdkBetas: () => {
      calls.push('betas')
      return ['context-beta']
    },
    getContextWindowForModel: (model, betas) => {
      calls.push(`window:${model}:${betas?.join(',')}`)
      return 200
    },
    calculateContextPercentages: (usage, contextWindowSize) => {
      calls.push(`calculate:${JSON.stringify(usage)}:${contextWindowSize}`)
      return { used: 25 }
    },
  }
}

describe('plan approval context usage orchestration', () => {
  test('does not resolve model state without usage data', () => {
    const calls: string[] = []
    expect(
      getPlanApprovalContextUsedPercent(
        createDependencies(calls),
        undefined,
        'plan',
      ),
    ).toBeNull()
    expect(calls).toEqual([])
  })

  test('preserves dependency order and optional token defaults', () => {
    const calls: string[] = []
    expect(
      getPlanApprovalContextUsedPercent(
        createDependencies(calls),
        {
          input_tokens: 10,
          cache_creation_input_tokens: null,
          cache_read_input_tokens: 40,
        },
        'plan',
      ),
    ).toBe(25)
    expect(calls).toEqual([
      'mainModel',
      'runtime:{"permissionMode":"plan","mainLoopModel":"configured-model","exceeds200kTokens":false}',
      'betas',
      'window:runtime-model:context-beta',
      'calculate:{"input_tokens":10,"cache_creation_input_tokens":0,"cache_read_input_tokens":40}:200',
    ])
  })
})
