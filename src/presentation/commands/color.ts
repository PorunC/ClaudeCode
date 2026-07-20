import type { ToolUseContext } from '../../Tool.js'
import type { ChangeSessionColorUseCase } from '../../application/session/changeSessionColor.js'
import {
  AGENT_COLORS,
  type AgentColorName,
} from '../../domain/agents/colors.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'

/** Map the session color use-case result to AppState and established CLI output. */
export async function runColorCommand(
  changeColor: ChangeSessionColorUseCase,
  onDone: LocalJSXCommandOnDone,
  context: ToolUseContext & LocalJSXCommandContext,
  args: string | undefined,
): Promise<null> {
  const result = await changeColor(args)
  const colorList = AGENT_COLORS.join(', ')

  switch (result.kind) {
    case 'forbidden-for-teammate':
      onDone(
        'Cannot set color: This session is a swarm teammate. Teammate colors are assigned by the team leader.',
        { display: 'system' },
      )
      return null
    case 'missing-color':
      onDone(
        `Please provide a color. Available colors: ${colorList}, default`,
        { display: 'system' },
      )
      return null
    case 'invalid-color':
      onDone(
        `Invalid color "${result.color}". Available colors: ${colorList}, default`,
        { display: 'system' },
      )
      return null
    case 'reset':
      updateDisplayedColor(context, undefined)
      onDone('Session color reset to default', { display: 'system' })
      return null
    case 'changed':
      updateDisplayedColor(context, result.color)
      onDone(`Session color set to: ${result.color}`, { display: 'system' })
      return null
  }
}

function updateDisplayedColor(
  context: ToolUseContext & LocalJSXCommandContext,
  color: AgentColorName | undefined,
): void {
  context.setAppState(prev => ({
    ...prev,
    standaloneAgentContext: {
      ...prev.standaloneAgentContext,
      name: prev.standaloneAgentContext?.name ?? '',
      color,
    },
  }))
}
