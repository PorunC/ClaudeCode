import { describe, expect, test } from 'bun:test'
import {
  buildSkillDiscoveryReminder,
  buildTeamContextReminder,
  buildVerifyPlanReminder,
} from './gatedAttachmentMessages.js'

describe('gated attachment message rules', () => {
  test('builds the byte-stable team coordination reminder', () => {
    expect(
      buildTeamContextReminder({
        teamName: 'platform',
        agentName: 'reviewer',
        teamConfigPath: '/tmp/team.json',
        taskListPath: '/tmp/tasks.json',
      }),
    ).toBe(`<system-reminder>
# Team Coordination

You are a teammate in team "platform".

**Your Identity:**
- Name: reviewer

**Team Resources:**
- Team config: /tmp/team.json
- Task list: /tmp/tasks.json

**Team Leader:** The team lead's name is "team-lead". Send updates and completion notifications to them.

Read the team config to discover your teammates' names. Check the task list periodically. Create new tasks when work should be divided. Mark tasks resolved when complete.

**IMPORTANT:** Always refer to teammates by their NAME (e.g., "team-lead", "analyzer", "researcher"), never by UUID. When messaging, use the name directly:

\`\`\`json
{
  "to": "team-lead",
  "message": "Your message here",
  "summary": "Brief 5-10 word preview"
}
\`\`\`
</system-reminder>`)
  })

  test('builds skill discovery context and suppresses an empty result', () => {
    expect(
      buildSkillDiscoveryReminder({
        skills: [
          { name: 'typescript', description: 'Project TypeScript rules' },
          { name: 'release', description: 'Release workflow' },
        ],
      }),
    ).toBe(
      'Skills relevant to your task:\n\n' +
        '- typescript: Project TypeScript rules\n' +
        '- release: Release workflow\n\n' +
        'These skills encode project-specific conventions. ' +
        'Invoke via Skill("<name>") for complete instructions.',
    )
    expect(buildSkillDiscoveryReminder({ skills: [] })).toBeNull()
  })

  test('keeps concrete verification tool names outside the rule', () => {
    expect(buildVerifyPlanReminder('VerifyPlanExecution', 'Agent')).toBe(
      'You have completed implementing the plan. Please call the ' +
        '"VerifyPlanExecution" tool directly (NOT the Agent tool or an agent) ' +
        'to verify that all plan items were completed correctly.',
    )
    expect(buildVerifyPlanReminder('', 'Agent')).toContain('call the "" tool')
  })
})
