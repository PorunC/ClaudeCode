import type { UUID } from 'crypto'
import {
  buildConversationBranch,
  deriveFirstPrompt,
  getInitialBranchTitle,
  getNextBranchTitle,
} from '../../domain/session/conversationBranch.js'
import type { Entry, LogOption, SerializedMessage } from '../../types/logs.js'

export type LoadedBranchTranscript =
  | { kind: 'unreadable' }
  | { kind: 'empty' }
  | { kind: 'loaded'; entries: Entry[] }

export type ResumeBranchedSession = (
  sessionId: UUID,
  log: LogOption,
  entrypoint: 'fork',
) => Promise<void>

export type BranchConversationInput = {
  customTitle?: string
  resume?: ResumeBranchedSession
}

export type BranchConversationResult =
  | {
      kind: 'resumed'
      originalSessionId: string
      requestedTitle?: string
    }
  | {
      kind: 'created'
      sessionId: UUID
      requestedTitle?: string
    }

export type BranchConversationDependencies = {
  createSessionId(): UUID
  getCurrentSessionId(): string
  getProjectDirectory(): string
  getCurrentTranscriptPath(): string
  getTranscriptPathForSession(sessionId: UUID): string
  ensureProjectDirectory(projectDirectory: string): Promise<void>
  loadTranscript(path: string): Promise<LoadedBranchTranscript>
  saveTranscript(path: string, entries: readonly Entry[]): Promise<void>
  searchSessionsByTitle(
    query: string,
    options?: { exact: boolean },
  ): Promise<Array<{ customTitle?: string }>>
  saveCustomTitle(
    sessionId: UUID,
    title: string,
    transcriptPath: string,
  ): Promise<void>
  trackConversationForked(input: {
    message_count: number
    has_custom_title: boolean
  }): void
  now(): Date
}

export type BranchConversationUseCase = (
  input: BranchConversationInput,
) => Promise<BranchConversationResult>

/** Create and optionally enter a branch while keeping storage behind ports. */
export async function branchConversation(
  dependencies: BranchConversationDependencies,
  input: BranchConversationInput,
): Promise<BranchConversationResult> {
  const forkSessionId = dependencies.createSessionId()
  const originalSessionId = dependencies.getCurrentSessionId()
  const projectDirectory = dependencies.getProjectDirectory()
  const forkPath = dependencies.getTranscriptPathForSession(forkSessionId)
  const currentTranscriptPath = dependencies.getCurrentTranscriptPath()

  await dependencies.ensureProjectDirectory(projectDirectory)
  const loadedTranscript = await dependencies.loadTranscript(
    currentTranscriptPath,
  )
  if (
    loadedTranscript.kind === 'unreadable' ||
    loadedTranscript.kind === 'empty'
  ) {
    throw new Error('No conversation to branch')
  }

  const built = buildConversationBranch(
    loadedTranscript.entries,
    originalSessionId,
    forkSessionId,
  )
  if (built.kind === 'no-messages') {
    throw new Error('No messages to branch')
  }

  await dependencies.saveTranscript(forkPath, built.branch.entries)

  const now = dependencies.now()
  const firstUserMessage = built.branch.serializedMessages.find(
    (
      message,
    ): message is Extract<SerializedMessage, { type: 'user' }> =>
      message.type === 'user',
  )
  const firstPrompt = deriveFirstPrompt(firstUserMessage)
  const baseName = input.customTitle ?? firstPrompt
  const initialTitle = getInitialBranchTitle(baseName)
  const exactMatches = await dependencies.searchSessionsByTitle(
    initialTitle,
    { exact: true },
  )
  const effectiveTitle =
    exactMatches.length === 0
      ? initialTitle
      : getNextBranchTitle(
          baseName,
          await dependencies.searchSessionsByTitle(
            `${baseName} (Branch`,
          ),
        )

  await dependencies.saveCustomTitle(
    forkSessionId,
    effectiveTitle,
    forkPath,
  )
  dependencies.trackConversationForked({
    message_count: built.branch.serializedMessages.length,
    has_custom_title: Boolean(input.customTitle),
  })

  const forkLog: LogOption = {
    date: now.toISOString().split('T')[0]!,
    messages: built.branch.serializedMessages,
    fullPath: forkPath,
    value: now.getTime(),
    created: now,
    modified: now,
    firstPrompt,
    messageCount: built.branch.serializedMessages.length,
    isSidechain: false,
    sessionId: forkSessionId,
    customTitle: effectiveTitle,
    contentReplacements: built.branch.contentReplacementRecords,
  }

  if (input.resume) {
    await input.resume(forkSessionId, forkLog, 'fork')
    return {
      kind: 'resumed',
      originalSessionId,
      requestedTitle: input.customTitle,
    }
  }

  return {
    kind: 'created',
    sessionId: forkSessionId,
    requestedTitle: input.customTitle,
  }
}

export function createBranchConversationUseCase(
  dependencies: BranchConversationDependencies,
): BranchConversationUseCase {
  return input => branchConversation(dependencies, input)
}
