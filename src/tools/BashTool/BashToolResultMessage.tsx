import type React from 'react'
import {
  BashToolResultMessage as BashToolResultPresentationMessage,
  type BashPresentationOutput,
} from '../../presentation/shell/BashToolResultMessage.js'
import { removeSandboxViolationTags } from '../../utils/sandbox/sandbox-ui-utils.js'

const dependencies = { removeSandboxViolationTags }

export default function BashToolResultMessage({
  content,
  verbose,
  timeoutMs,
}: {
  content: Omit<BashPresentationOutput, 'interrupted'>
  verbose: boolean
  timeoutMs?: number
}): React.ReactNode {
  return (
    <BashToolResultPresentationMessage
      content={content}
      verbose={verbose}
      timeoutMs={timeoutMs}
      dependencies={dependencies}
    />
  )
}
