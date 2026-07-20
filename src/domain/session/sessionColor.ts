import {
  AGENT_COLORS,
  type AgentColorName,
} from '../agents/colors.js'

const RESET_ALIASES = new Set([
  'default',
  'reset',
  'none',
  'gray',
  'grey',
])

export type SessionColorSelection =
  | { kind: 'missing' }
  | { kind: 'reset' }
  | { kind: 'selected'; color: AgentColorName }
  | { kind: 'invalid'; color: string }

/** Normalize a color command argument and classify it without side effects. */
export function selectSessionColor(
  input: string | undefined,
): SessionColorSelection {
  if (!input || input.trim() === '') return { kind: 'missing' }

  const color = input.trim().toLowerCase()
  if (RESET_ALIASES.has(color)) return { kind: 'reset' }
  if (AGENT_COLORS.includes(color as AgentColorName)) {
    return { kind: 'selected', color: color as AgentColorName }
  }
  return { kind: 'invalid', color }
}
