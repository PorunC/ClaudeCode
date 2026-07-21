import type { ReactNode } from 'react'
import { Box, Text } from '../../ink.js'
import { getAgentDisplayType } from './agentGroupModel.js'

export type AgentToolUseInput = {
  description?: string
  prompt?: string
  subagent_type?: string
  name?: string
  team_name?: string
  model?: string
}

export type AgentToolModelPresentationDependencies<TModel> = {
  getMainModel(): TModel
  parseModel(model: string): TModel
  renderModelName(model: TModel): string
}

export function renderAgentToolUseMessage(
  input: Pick<AgentToolUseInput, 'description' | 'prompt'>,
): ReactNode {
  if (!input.description || !input.prompt) {
    return null
  }
  return input.description
}

export function renderAgentToolUseTag<TModel>(
  input: Pick<AgentToolUseInput, 'model'>,
  dependencies: AgentToolModelPresentationDependencies<TModel>,
): ReactNode {
  const tags: ReactNode[] = []
  if (input.model) {
    const mainModel = dependencies.getMainModel()
    const agentModel = dependencies.parseModel(input.model)
    if (agentModel !== mainModel) {
      tags.push(
        <Box key="model" flexWrap="nowrap" marginLeft={1}>
          <Text dimColor>{dependencies.renderModelName(agentModel)}</Text>
        </Box>,
      )
    }
  }
  if (tags.length === 0) {
    return null
  }
  return <>{tags}</>
}

export function getAgentToolUserFacingName(
  input: AgentToolUseInput | undefined,
  generalPurposeAgentType: string,
): string {
  return getAgentDisplayType(input, generalPurposeAgentType)
}

export function getAgentToolUserFacingBackgroundColor<TColor>(
  input: Pick<AgentToolUseInput, 'subagent_type'> | undefined,
  getColor: (subagentType: string) => TColor | undefined,
): TColor | undefined {
  if (!input?.subagent_type) {
    return undefined
  }
  return getColor(input.subagent_type)
}
