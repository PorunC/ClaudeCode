import type { ReactNode } from 'react'
import { AgentProgressLine } from '../../components/AgentProgressLine.js'
import { ToolUseLoader } from '../../components/ToolUseLoader.js'
import { CtrlOToExpand } from '../../components/CtrlOToExpand.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { Box, Text } from '../../ink.js'
import {
  buildAgentGroupViewModel,
  type AgentGroupParsedInput,
  type AgentGroupToolUse,
} from './agentGroupModel.js'

export type AgentToolGroupEntry<TProgress> = {
  id: string
  input: unknown
  isResolved: boolean
  isError: boolean
  isInProgress: boolean
  progressMessages: TProgress[]
  outputStatus?: string
}

export type AgentToolGroupPresentationDependencies<TProgress, TTools, TColor> = {
  parseInput(input: unknown):
    | { success: true; data: AgentGroupParsedInput }
    | { success: false }
  calculateStats(progressMessages: TProgress[]): {
    toolUseCount: number
    tokens: number | null
  }
  selectLastToolInfo(progressMessages: TProgress[], tools: TTools): string | null
  getColor(subagentType: string): TColor | undefined
  generalPurposeAgentType: string
}

export function renderAgentToolGroup<TProgress, TTools, TColor>(
  toolUses: AgentToolGroupEntry<TProgress>[],
  options: {
    shouldAnimate: boolean
    tools: TTools
  },
  dependencies: AgentToolGroupPresentationDependencies<TProgress, TTools, TColor>,
): ReactNode | null {
  const group = buildAgentGroupViewModel(
    toolUses.map<AgentGroupToolUse<TProgress>>(toolUse => ({
      id: toolUse.id,
      input: toolUse.input,
      isResolved: toolUse.isResolved,
      isError: toolUse.isError,
      progressMessages: toolUse.progressMessages,
      outputStatus: toolUse.outputStatus,
    })),
    {
      ...dependencies,
      selectLastToolInfo: progressMessages =>
        dependencies.selectLastToolInfo(progressMessages, options.tools),
    },
  )
  const {
    agents: agentStats,
    anyUnresolved,
    anyError,
    allComplete,
    allSameType,
    commonType,
    allAsync,
  } = group

  return (
    <Box flexDirection="column" marginTop={1}>
      <Box flexDirection="row">
        <ToolUseLoader
          shouldAnimate={options.shouldAnimate && anyUnresolved}
          isUnresolved={anyUnresolved}
          isError={anyError}
        />
        <Text>
          {allComplete ? (
            allAsync ? (
              <>
                <Text bold>{toolUses.length}</Text> background agents launched{' '}
                <Text dimColor>
                  <KeyboardShortcutHint shortcut="↓" action="manage" parens />
                </Text>
              </>
            ) : (
              <>
                <Text bold>{toolUses.length}</Text>{' '}
                {commonType ? `${commonType} agents` : 'agents'} finished
              </>
            )
          ) : (
            <>
              Running <Text bold>{toolUses.length}</Text>{' '}
              {commonType ? `${commonType} agents` : 'agents'}…
            </>
          )}{' '}
        </Text>
        {!allAsync && <CtrlOToExpand />}
      </Box>
      {agentStats.map((stat, index) => (
        <AgentProgressLine
          key={stat.id}
          agentType={stat.agentType}
          description={stat.description}
          descriptionColor={stat.descriptionColor as never}
          taskDescription={stat.taskDescription}
          toolUseCount={stat.toolUseCount}
          tokens={stat.tokens}
          color={stat.color as never}
          isLast={index === agentStats.length - 1}
          isResolved={stat.isResolved}
          isError={stat.isError}
          isAsync={stat.isAsync}
          shouldAnimate={options.shouldAnimate}
          lastToolInfo={stat.lastToolInfo}
          hideType={allSameType}
          name={stat.name}
        />
      ))}
    </Box>
  )
}
