import type { UUID } from 'crypto'
import type { SessionMetadataState } from '../../domain/session/sessionMetadataState.js'
import type { Entry } from '../../types/logs.js'

export type SessionMetadataSource = 'user' | 'auto'

type SessionMetadataEntry = Extract<
  Entry,
  {
    type:
      | 'custom-title'
      | 'ai-title'
      | 'task-summary'
      | 'tag'
      | 'agent-name'
      | 'agent-color'
      | 'pr-link'
  }
>

type SessionMetadataStorageDependencies = {
  getTranscriptPath(sessionId: UUID): string
  appendEntry(fullPath: string, entry: SessionMetadataEntry): void
  getCurrentSessionId(): string
  updateCurrentSessionMetadata(metadata: Partial<SessionMetadataState>): void
}

type SessionMetadataRuntimeDependencies = {
  synchronizeRuntimeSessionName(agentName: string): void | Promise<void>
  now(): string
}

type SessionMetadataTelemetryDependencies = {
  trackSessionRenamed(source: SessionMetadataSource): void
  trackSessionTagged(): void
  trackSessionLinkedToPr(prNumber: number): void
  trackAgentNameSet(source: SessionMetadataSource): void
  trackAgentColorSet(): void
}

export type SessionMetadataPersistenceDependencies =
  SessionMetadataStorageDependencies &
    SessionMetadataRuntimeDependencies &
    SessionMetadataTelemetryDependencies

type CustomTitleDependencies = SessionMetadataStorageDependencies &
  Pick<SessionMetadataTelemetryDependencies, 'trackSessionRenamed'>

type AppendOnlyMetadataDependencies = Pick<
  SessionMetadataStorageDependencies,
  'getTranscriptPath' | 'appendEntry'
>

type TaskSummaryDependencies = AppendOnlyMetadataDependencies &
  Pick<SessionMetadataRuntimeDependencies, 'now'>

type TagDependencies = SessionMetadataStorageDependencies &
  Pick<SessionMetadataTelemetryDependencies, 'trackSessionTagged'>

type PrLinkDependencies = SessionMetadataStorageDependencies &
  Pick<SessionMetadataRuntimeDependencies, 'now'> &
  Pick<SessionMetadataTelemetryDependencies, 'trackSessionLinkedToPr'>

type AgentNameDependencies = SessionMetadataStorageDependencies &
  Pick<SessionMetadataRuntimeDependencies, 'synchronizeRuntimeSessionName'> &
  Pick<SessionMetadataTelemetryDependencies, 'trackAgentNameSet'>

type AgentColorDependencies = SessionMetadataStorageDependencies &
  Pick<SessionMetadataTelemetryDependencies, 'trackAgentColorSet'>

type SessionMetadataTarget = {
  sessionId: UUID
  fullPath?: string
}

type CustomTitleInput = SessionMetadataTarget & {
  customTitle: string
  source: SessionMetadataSource
}

type AiGeneratedTitleInput = {
  sessionId: UUID
  aiTitle: string
}

type TaskSummaryInput = {
  sessionId: UUID
  summary: string
}

type TagInput = SessionMetadataTarget & {
  tag: string
}

type PrLinkInput = SessionMetadataTarget & {
  prNumber: number
  prUrl: string
  prRepository: string
}

type AgentNameInput = SessionMetadataTarget & {
  agentName: string
  source: SessionMetadataSource
}

type AgentColorInput = SessionMetadataTarget & {
  agentColor: string
}

function resolveTranscriptPath(
  dependencies: Pick<SessionMetadataStorageDependencies, 'getTranscriptPath'>,
  target: SessionMetadataTarget,
): string {
  return target.fullPath ?? dependencies.getTranscriptPath(target.sessionId)
}

export function persistCustomTitle(
  dependencies: CustomTitleDependencies,
  input: CustomTitleInput,
): void {
  const fullPath = resolveTranscriptPath(dependencies, input)
  dependencies.appendEntry(fullPath, {
    type: 'custom-title',
    customTitle: input.customTitle,
    sessionId: input.sessionId,
  })
  if (input.sessionId === dependencies.getCurrentSessionId()) {
    dependencies.updateCurrentSessionMetadata({
      customTitle: input.customTitle,
    })
  }
  dependencies.trackSessionRenamed(input.source)
}

export function persistAiGeneratedTitle(
  dependencies: AppendOnlyMetadataDependencies,
  input: AiGeneratedTitleInput,
): void {
  const fullPath = dependencies.getTranscriptPath(input.sessionId)
  dependencies.appendEntry(fullPath, {
    type: 'ai-title',
    aiTitle: input.aiTitle,
    sessionId: input.sessionId,
  })
}

export function persistTaskSummary(
  dependencies: TaskSummaryDependencies,
  input: TaskSummaryInput,
): void {
  const fullPath = dependencies.getTranscriptPath(input.sessionId)
  dependencies.appendEntry(fullPath, {
    type: 'task-summary',
    summary: input.summary,
    sessionId: input.sessionId,
    timestamp: dependencies.now(),
  })
}

export function persistTag(
  dependencies: TagDependencies,
  input: TagInput,
): void {
  const fullPath = resolveTranscriptPath(dependencies, input)
  dependencies.appendEntry(fullPath, {
    type: 'tag',
    tag: input.tag,
    sessionId: input.sessionId,
  })
  if (input.sessionId === dependencies.getCurrentSessionId()) {
    dependencies.updateCurrentSessionMetadata({ tag: input.tag })
  }
  dependencies.trackSessionTagged()
}

export function persistPrLink(
  dependencies: PrLinkDependencies,
  input: PrLinkInput,
): void {
  const fullPath = resolveTranscriptPath(dependencies, input)
  dependencies.appendEntry(fullPath, {
    type: 'pr-link',
    sessionId: input.sessionId,
    prNumber: input.prNumber,
    prUrl: input.prUrl,
    prRepository: input.prRepository,
    timestamp: dependencies.now(),
  })
  if (input.sessionId === dependencies.getCurrentSessionId()) {
    dependencies.updateCurrentSessionMetadata({
      prNumber: input.prNumber,
      prUrl: input.prUrl,
      prRepository: input.prRepository,
    })
  }
  dependencies.trackSessionLinkedToPr(input.prNumber)
}

export function persistAgentName(
  dependencies: AgentNameDependencies,
  input: AgentNameInput,
): void {
  const fullPath = resolveTranscriptPath(dependencies, input)
  dependencies.appendEntry(fullPath, {
    type: 'agent-name',
    agentName: input.agentName,
    sessionId: input.sessionId,
  })
  if (input.sessionId === dependencies.getCurrentSessionId()) {
    dependencies.updateCurrentSessionMetadata({ agentName: input.agentName })
    void dependencies.synchronizeRuntimeSessionName(input.agentName)
  }
  dependencies.trackAgentNameSet(input.source)
}

export function persistAgentColor(
  dependencies: AgentColorDependencies,
  input: AgentColorInput,
): void {
  const fullPath = resolveTranscriptPath(dependencies, input)
  dependencies.appendEntry(fullPath, {
    type: 'agent-color',
    agentColor: input.agentColor,
    sessionId: input.sessionId,
  })
  if (input.sessionId === dependencies.getCurrentSessionId()) {
    dependencies.updateCurrentSessionMetadata({ agentColor: input.agentColor })
  }
  dependencies.trackAgentColorSet()
}
