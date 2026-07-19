import { wrapInSystemReminder } from './systemReminder.js'

export type TeamContextReminderInput = Readonly<{
  teamName: string
  agentName: string
  teamConfigPath: string
  taskListPath: string
}>

export type SkillDiscoveryReminderInput = Readonly<{
  skills: readonly Readonly<{
    name: string
    description: string
  }>[]
}>

/** Build the persisted team-coordination reminder without reading runtime state. */
export function buildTeamContextReminder(
  input: TeamContextReminderInput,
): string {
  return wrapInSystemReminder(`# Team Coordination

You are a teammate in team "${input.teamName}".

**Your Identity:**
- Name: ${input.agentName}

**Team Resources:**
- Team config: ${input.teamConfigPath}
- Task list: ${input.taskListPath}

**Team Leader:** The team lead's name is "team-lead". Send updates and completion notifications to them.

Read the team config to discover your teammates' names. Check the task list periodically. Create new tasks when work should be divided. Mark tasks resolved when complete.

**IMPORTANT:** Always refer to teammates by their NAME (e.g., "team-lead", "analyzer", "researcher"), never by UUID. When messaging, use the name directly:

\`\`\`json
{
  "to": "team-lead",
  "message": "Your message here",
  "summary": "Brief 5-10 word preview"
}
\`\`\``)
}

/** Build skill-search context when the compiled feature supplies candidates. */
export function buildSkillDiscoveryReminder(
  input: SkillDiscoveryReminderInput,
): string | null {
  if (input.skills.length === 0) return null

  const lines = input.skills.map(
    skill => `- ${skill.name}: ${skill.description}`,
  )
  return (
    `Skills relevant to your task:\n\n${lines.join('\n')}\n\n` +
    `These skills encode project-specific conventions. ` +
    `Invoke via Skill("<name>") for complete instructions.`
  )
}

/** Build the verify-plan reminder with build-selected concrete tool names. */
export function buildVerifyPlanReminder(
  verifyPlanToolName: string,
  agentToolName: string,
): string {
  return `You have completed implementing the plan. Please call the "${verifyPlanToolName}" tool directly (NOT the ${agentToolName} tool or an agent) to verify that all plan items were completed correctly.`
}
