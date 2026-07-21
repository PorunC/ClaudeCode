import type React from 'react'
import { Markdown } from '../../components/Markdown.js'
import { Box, Text } from '../../ink.js'

export type AgentPromptDisplayProps = {
  prompt: string
  theme?: string
  dim?: boolean
}

export type AgentResponseDisplayProps = {
  content: Array<{ type: string; text: string }>
  theme?: string
}

export function AgentPromptDisplay({
  prompt,
  dim: _dim = false,
}: AgentPromptDisplayProps): React.ReactNode {
  return (
    <Box flexDirection="column">
      <Text color="success" bold>
        Prompt:
      </Text>
      <Box paddingLeft={2}>
        <Markdown>{prompt}</Markdown>
      </Box>
    </Box>
  )
}

export function AgentResponseDisplay({
  content,
}: AgentResponseDisplayProps): React.ReactNode {
  return (
    <Box flexDirection="column">
      <Text color="success" bold>
        Response:
      </Text>
      {content.map((block, index) => (
        <Box key={index} paddingLeft={2} marginTop={index === 0 ? 0 : 1}>
          <Markdown>{block.text}</Markdown>
        </Box>
      ))}
    </Box>
  )
}
