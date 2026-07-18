import {
  AGENT_COLORS,
  type AgentColorName,
} from '../../domain/agents/colors.js'

const teammateColorAssignments = new Map<string, AgentColorName>()
let colorIndex = 0

export function assignTeammateColor(teammateId: string): AgentColorName {
  const existing = teammateColorAssignments.get(teammateId)
  if (existing) return existing

  const color = AGENT_COLORS[colorIndex % AGENT_COLORS.length]!
  teammateColorAssignments.set(teammateId, color)
  colorIndex++
  return color
}

export function getTeammateColor(
  teammateId: string,
): AgentColorName | undefined {
  return teammateColorAssignments.get(teammateId)
}

export function clearTeammateColors(): void {
  teammateColorAssignments.clear()
  colorIndex = 0
}
