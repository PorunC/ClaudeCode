import { describe, expect, test } from 'bun:test'
import {
  buildAutoModeReminder,
  buildPlanModeReminder,
  PLAN_PHASE4_CONTROL,
  type PlanModeReminderPolicy,
  type PlanPhase4Variant,
} from './modeReminders.js'

type PolicyOptions = {
  interview?: boolean
  agentsEnabled?: boolean
  agentCount?: number
  exploreAgentCount?: number
  phase4Variant?: PlanPhase4Variant
  readOnlyTools?: string
}

function createPolicy(options: PolicyOptions = {}): {
  policy: PlanModeReminderPolicy
  calls: string[]
} {
  const calls: string[] = []
  return {
    calls,
    policy: {
      names: {
        askUserQuestionTool: 'AskQuestionX',
        exitPlanModeTool: 'ExitPlanX',
        exploreAgentType: 'ExploreX',
        fileEditTool: 'EditX',
        fileWriteTool: 'WriteX',
        planAgentType: 'PlanX',
      },
      areExplorePlanAgentsEnabled() {
        calls.push('agents-enabled')
        return options.agentsEnabled ?? false
      },
      getExploreAgentCount() {
        calls.push('explore-count')
        return options.exploreAgentCount ?? 1
      },
      getPlanAgentCount() {
        calls.push('plan-count')
        return options.agentCount ?? 1
      },
      getPlanPhase4Variant() {
        calls.push('phase4')
        return options.phase4Variant ?? null
      },
      getReadOnlyToolNames() {
        calls.push('read-only-tools')
        return options.readOnlyTools ?? 'ReadX, GlobX, GrepX'
      },
      isInterviewPhaseEnabled() {
        calls.push('interview')
        return options.interview ?? false
      },
    },
  }
}

describe('mode reminder domain rules', () => {
  test('builds subagent reminders without consulting runtime policy', () => {
    const { policy, calls } = createPolicy({
      interview: true,
      phase4Variant: 'cap',
    })
    const reminder = buildPlanModeReminder(
      {
        reminderType: 'full',
        isSubAgent: true,
        planFilePath: '/tmp/plan.md',
        planExists: true,
      },
      policy,
    )

    expect(calls).toEqual([])
    expect(reminder).toContain(
      'A plan file already exists at /tmp/plan.md',
    )
    expect(reminder).toContain('using the EditX tool if you need to')
    expect(reminder).toContain('using the AskQuestionX tool')
  })

  test('builds sparse reminders after consulting only the interview gate', () => {
    const iterative = createPolicy({ interview: true })
    const fivePhase = createPolicy({ interview: false })
    const input = {
      reminderType: 'sparse' as const,
      planFilePath: '/tmp/plan.md',
      planExists: false,
    }

    expect(buildPlanModeReminder(input, iterative.policy)).toContain(
      'Follow iterative workflow',
    )
    expect(iterative.calls).toEqual(['interview'])
    expect(buildPlanModeReminder(input, fivePhase.policy)).toContain(
      'Follow 5-phase workflow',
    )
    expect(fivePhase.calls).toEqual(['interview'])
  })

  test('builds interview reminders with lazy read-only policy dependencies', () => {
    const { policy, calls } = createPolicy({
      interview: true,
      agentsEnabled: true,
      readOnlyTools: 'ReadX, FindX, SearchX',
      agentCount: 9,
      exploreAgentCount: 8,
      phase4Variant: 'cap',
    })
    const reminder = buildPlanModeReminder(
      {
        reminderType: 'full',
        planFilePath: '/tmp/new-plan.md',
        planExists: false,
      },
      policy,
    )

    expect(calls).toEqual([
      'interview',
      'read-only-tools',
      'agents-enabled',
    ])
    expect(reminder).toContain('## Iterative Planning Workflow')
    expect(reminder).toContain('Use ReadX, FindX, SearchX to read code')
    expect(reminder).toContain('use the ExploreX agent type')
    expect(reminder).not.toContain('Hard limit: 40 lines')
  })

  test('builds five-phase reminders with stable policy call order', () => {
    const variantText: Array<[PlanPhase4Variant, string]> = [
      [null, 'Begin with a **Context** section'],
      ['trim', 'One-line **Context**'],
      ['cut', 'Do NOT write a Context or Background section'],
      ['cap', '**Hard limit: 40 lines.**'],
    ]

    for (const [phase4Variant, expected] of variantText) {
      const { policy, calls } = createPolicy({
        interview: false,
        agentCount: 2,
        exploreAgentCount: 3,
        phase4Variant,
      })
      const reminder = buildPlanModeReminder(
        {
          reminderType: 'full',
          planFilePath: '/tmp/plan.md',
          planExists: true,
        },
        policy,
      )

      expect(calls).toEqual([
        'interview',
        'plan-count',
        'explore-count',
        'phase4',
      ])
      expect(reminder).toContain(expected)
      expect(reminder).toContain('Launch up to 3 ExploreX agents')
      expect(reminder).toContain('Launch PlanX agent(s)')
      expect(reminder).toContain('Use up to 2 agents')
      expect(reminder).toContain('Call ExitPlanX')
    }
  })

  test('retains the established control phase text', () => {
    expect(PLAN_PHASE4_CONTROL).toStartWith('### Phase 4: Final Plan')
    expect(PLAN_PHASE4_CONTROL).toContain(
      'Include a verification section describing how to test the changes end-to-end',
    )
  })

  test('builds full and sparse auto-mode reminders', () => {
    expect(buildAutoModeReminder('full')).toContain('## Auto Mode Active')
    expect(buildAutoModeReminder('full')).toContain(
      'Avoid data exfiltration',
    )
    expect(buildAutoModeReminder('sparse')).toBe(
      'Auto mode still active (see full instructions earlier in conversation). Execute autonomously, minimize interruptions, prefer action over planning.',
    )
  })
})
