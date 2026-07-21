import type { ReactNode } from 'react'

export type AgentToolErrorOptions<TProgress, TTools> = {
  progressMessagesForMessage: TProgress[]
  tools: TTools
  verbose: boolean
  isTranscriptMode?: boolean
}

export type AgentToolErrorPresentationDependencies<
  TProgress,
  TTools,
  TResult,
  TMessageRenderer,
> = {
  renderProgress(
    progressMessages: TProgress[],
    options: {
      tools: TTools
      verbose: boolean
      isTranscriptMode?: boolean
    },
    renderMessage: TMessageRenderer,
  ): ReactNode
  renderFallback(result: TResult, verbose: boolean): ReactNode
}

export function renderAgentToolErrorMessage<
  TProgress,
  TTools,
  TResult,
  TMessageRenderer,
>(
  result: TResult,
  options: AgentToolErrorOptions<TProgress, TTools>,
  renderMessage: TMessageRenderer,
  dependencies: AgentToolErrorPresentationDependencies<
    TProgress,
    TTools,
    TResult,
    TMessageRenderer
  >,
): ReactNode {
  return (
    <>
      {dependencies.renderProgress(
        options.progressMessagesForMessage,
        {
          tools: options.tools,
          verbose: options.verbose,
          isTranscriptMode: options.isTranscriptMode,
        },
        renderMessage,
      )}
      {dependencies.renderFallback(result, options.verbose)}
    </>
  )
}
