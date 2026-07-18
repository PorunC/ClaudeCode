import { afterEach, describe, expect, test } from 'bun:test'
import { AGENT_COLORS } from '../../domain/agents/colors.js'
import {
  assignTeammateColor,
  clearTeammateColors,
  getTeammateColor,
} from './colorAssignments.js'

describe('teammate color assignments', () => {
  afterEach(clearTeammateColors)

  test('keeps stable assignments and advances through the domain palette', () => {
    const assignments = AGENT_COLORS.map((_, index) =>
      assignTeammateColor(`agent-${index}`),
    )

    expect(assignments).toEqual(AGENT_COLORS)
    expect(assignTeammateColor('agent-0')).toBe(AGENT_COLORS[0])
    expect(getTeammateColor('agent-0')).toBe(AGENT_COLORS[0])
    expect(assignTeammateColor('next-agent')).toBe(AGENT_COLORS[0])
  })

  test('resets assignments and palette position together', () => {
    assignTeammateColor('first')
    clearTeammateColors()

    expect(getTeammateColor('first')).toBeUndefined()
    expect(assignTeammateColor('second')).toBe(AGENT_COLORS[0])
  })

  test('keeps legacy color exports connected to their new owners', async () => {
    const [layout, agentColors] = await Promise.all([
      import('../../utils/swarm/teammateLayoutManager.js'),
      import('../../tools/AgentTool/agentColorManager.js'),
    ])

    expect(layout.assignTeammateColor).toBe(assignTeammateColor)
    expect(layout.getTeammateColor).toBe(getTeammateColor)
    expect(layout.clearTeammateColors).toBe(clearTeammateColors)
    expect(agentColors.AGENT_COLORS).toBe(AGENT_COLORS)
  })
})
