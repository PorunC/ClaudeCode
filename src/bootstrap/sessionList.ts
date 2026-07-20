import {
  renameStoredSession,
  type RenameStoredSessionUseCase,
} from '../application/session/renameStoredSession.js'
import {
  isSessionListEntryVisible,
  type SessionListEntryVisibility,
} from '../application/session/sessionListVisibility.js'
import {
  loadSessionListWorkspace,
  type LoadSessionListWorkspaceUseCase,
  type SessionListInteractions,
} from '../application/session/sessionListRuntime.js'
import { persistStoredSessionTitle } from '../infrastructure/session/sessionNamePersistence.js'
import { logEvent } from '../services/analytics/index.js'
import { getWorktreePaths } from '../utils/getWorktreePaths.js'
import { getBranch } from '../utils/git.js'
import {
  getFirstMeaningfulUserMessageTextContent,
  isCustomTitleEnabled,
} from '../utils/sessionStorage.js'
import { getSessionId } from './state.js'

export const renameStoredSessionUseCase: RenameStoredSessionUseCase = input =>
  renameStoredSession(
    { persistTitle: persistStoredSessionTitle },
    input,
  )

export const isSessionListEntryVisibleUseCase: SessionListEntryVisibility =
  log =>
    isSessionListEntryVisible(
      {
        getCurrentSessionId: getSessionId,
        getFirstMeaningfulUserText:
          getFirstMeaningfulUserMessageTextContent,
      },
      log,
    )

export const loadSessionListWorkspaceUseCase:
  LoadSessionListWorkspaceUseCase = input =>
    loadSessionListWorkspace({ getBranch, getWorktreePaths }, input)

export function createSessionListInteractions(
  track: typeof logEvent,
): SessionListInteractions {
  return {
    searchToggled: enabled =>
      track('tengu_session_search_toggled', { enabled }),
    agenticSearchStarted: queryLength =>
      track('tengu_agentic_search_started', {
        query_length: queryLength,
      }),
    agenticSearchCompleted: (queryLength, resultsCount) =>
      track('tengu_agentic_search_completed', {
        query_length: queryLength,
        results_count: resultsCount,
      }),
    agenticSearchFailed: queryLength =>
      track('tengu_agentic_search_error', {
        query_length: queryLength,
      }),
    agenticSearchCancelled: () =>
      track('tengu_agentic_search_cancelled', {}),
    tagFilterChanged: (isAll, tagCount) =>
      track('tengu_session_tag_filter_changed', {
        is_all: isAll,
        tag_count: tagCount,
      }),
    allProjectsToggled: enabled =>
      track('tengu_session_all_projects_toggled', { enabled }),
    branchFilterToggled: enabled =>
      track('tengu_session_branch_filter_toggled', { enabled }),
    worktreeFilterToggled: enabled =>
      track('tengu_session_worktree_filter_toggled', { enabled }),
    renameStarted: () => track('tengu_session_rename_started', {}),
    previewOpened: messageCount =>
      track('tengu_session_preview_opened', { messageCount }),
    groupExpanded: () => track('tengu_session_group_expanded', {}),
  }
}

export const sessionListInteractions = createSessionListInteractions(logEvent)

/** Read the established gate at component composition time. */
export function isSessionListRenameEnabled(): boolean {
  return isCustomTitleEnabled()
}
