import type React from 'react'
import {
  AttachmentList as BriefAttachmentList,
  renderBriefToolResultMessage,
  renderToolUseMessage,
  type BriefPresentationOptions,
  type BriefPresentationOutput,
} from '../../presentation/brief/BriefToolResult.js'
import { getDisplayPath } from '../../utils/file.js'
import { formatBriefTimestamp } from '../../utils/formatBriefTimestamp.js'

const presentationDependencies = {
  getDisplayPath,
  formatTimestamp: formatBriefTimestamp,
}

export { renderToolUseMessage }

export function renderToolResultMessage(
  output: BriefPresentationOutput,
  progressMessages: unknown[],
  options?: BriefPresentationOptions,
): React.ReactNode {
  return renderBriefToolResultMessage(
    output,
    progressMessages,
    options,
    presentationDependencies,
  )
}

export function AttachmentList({
  attachments,
}: {
  attachments: BriefPresentationOutput['attachments']
}): React.ReactNode {
  return BriefAttachmentList({
    attachments,
    getDisplayPath,
  })
}
