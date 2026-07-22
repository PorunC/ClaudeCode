import type { Message } from '../../types/message.js'

export type TranscriptShareResult = {
  success: boolean
  transcriptId?: string
}

export type TranscriptShareTrigger =
  | 'bad_feedback_survey'
  | 'good_feedback_survey'
  | 'frustration'
  | 'memory_survey'

export type TranscriptShareRequest = Readonly<{
  content: string
  appearanceId: string
}>

export type SubmitTranscriptShareDependencies = Readonly<{
  normalizeMessages(messages: Message[]): unknown
  extractAgentIds(messages: Message[]): string[]
  loadSubagentTranscripts(
    agentIds: string[],
  ): Promise<Record<string, Message[]>>
  loadRawTranscript(): Promise<string | undefined>
  version(): string
  platform(): string
  stringify(value: unknown): string
  redact(text: string): string
  send(request: TranscriptShareRequest): Promise<TranscriptShareResult>
  logInfo(message: string): void
  logError(error: unknown): void
}>

/** Compose transcript collection and upload without owning external I/O. */
export function createSubmitTranscriptShare(
  dependencies: SubmitTranscriptShareDependencies,
): (
  messages: Message[],
  trigger: TranscriptShareTrigger,
  appearanceId: string,
) => Promise<TranscriptShareResult> {
  return async function submitTranscriptShare(
    messages: Message[],
    trigger: TranscriptShareTrigger,
    appearanceId: string,
  ): Promise<TranscriptShareResult> {
    try {
      dependencies.logInfo('Collecting transcript for sharing')

      const transcript = dependencies.normalizeMessages(messages)
      const agentIds = dependencies.extractAgentIds(messages)
      const subagentTranscripts =
        await dependencies.loadSubagentTranscripts(agentIds)
      const rawTranscriptJsonl = await dependencies.loadRawTranscript()

      const data = {
        trigger,
        version: dependencies.version(),
        platform: dependencies.platform(),
        transcript,
        subagentTranscripts:
          Object.keys(subagentTranscripts).length > 0
            ? subagentTranscripts
            : undefined,
        rawTranscriptJsonl,
      }

      const content = dependencies.redact(dependencies.stringify(data))
      const result = await dependencies.send({ content, appearanceId })

      if (result.success) {
        dependencies.logInfo('Transcript shared successfully')
      }
      return result
    } catch (error) {
      dependencies.logError(error)
      return { success: false }
    }
  }
}
