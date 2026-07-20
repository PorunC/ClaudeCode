import { expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import { LogSelector as CompatibilityLogSelector } from '../components/LogSelector.js'
import { renderSync } from '../ink/root.js'
import { LogSelector as PresentationLogSelector } from '../presentation/session/LogSelector.js'
import { createSessionListInteractions } from './sessionList.js'

test('session selector facade preserves its signature and layer boundary', async () => {
  expect(CompatibilityLogSelector.length).toBe(1)
  expect(PresentationLogSelector.length).toBe(1)
  expect(CompatibilityLogSelector).not.toBe(PresentationLogSelector)

  const [facadeSource, presentationSource] = await Promise.all([
    Bun.file(new URL('../components/LogSelector.tsx', import.meta.url)).text(),
    Bun.file(
      new URL('../presentation/session/LogSelector.tsx', import.meta.url),
    ).text(),
  ])

  expect(facadeSource).not.toContain('sessionStorage')
  expect(facadeSource).toContain('/bootstrap/sessionList.js')
  expect(facadeSource).toContain('/presentation/session/LogSelector.js')
  expect(presentationSource).not.toContain('sessionStorage')
  expect(presentationSource).not.toContain('/bootstrap/')
  expect(presentationSource).not.toContain('/services/analytics/')
  expect(presentationSource).not.toContain('/utils/git.js')
  expect(presentationSource).not.toContain('/utils/getWorktreePaths.js')
  expect(presentationSource).toContain('/application/session/')
})

test('session selector composition preserves interaction telemetry', () => {
  const events: unknown[] = []
  const interactions = createSessionListInteractions(
    ((eventName: string, metadata: unknown) => {
      events.push([eventName, metadata])
    }) as never,
  )

  interactions.searchToggled(true)
  interactions.agenticSearchStarted(12)
  interactions.agenticSearchCompleted(12, 3)
  interactions.agenticSearchFailed(7)
  interactions.agenticSearchCancelled()
  interactions.tagFilterChanged(false, 4)
  interactions.allProjectsToggled(true)
  interactions.branchFilterToggled(false)
  interactions.worktreeFilterToggled(true)
  interactions.renameStarted()
  interactions.previewOpened(42)
  interactions.groupExpanded()

  expect(events).toEqual([
    ['tengu_session_search_toggled', { enabled: true }],
    ['tengu_agentic_search_started', { query_length: 12 }],
    [
      'tengu_agentic_search_completed',
      { query_length: 12, results_count: 3 },
    ],
    ['tengu_agentic_search_error', { query_length: 7 }],
    ['tengu_agentic_search_cancelled', {}],
    [
      'tengu_session_tag_filter_changed',
      { is_all: false, tag_count: 4 },
    ],
    ['tengu_session_all_projects_toggled', { enabled: true }],
    ['tengu_session_branch_filter_toggled', { enabled: false }],
    ['tengu_session_worktree_filter_toggled', { enabled: true }],
    ['tengu_session_rename_started', {}],
    ['tengu_session_preview_opened', { messageCount: 42 }],
    ['tengu_session_group_expanded', {}],
  ])
})

test('session selector compatibility composition renders', async () => {
  const output = new PassThrough()
  const instance = renderSync(
    React.createElement(CompatibilityLogSelector, {
      logs: [],
      maxHeight: 8,
      forceWidth: 80,
      onSelect: () => {},
    }),
    {
      stdout: output as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: true,
    },
  )

  try {
    await new Promise(resolve => setImmediate(resolve))
    expect(instance).toBeDefined()
  } finally {
    instance.unmount()
    instance.cleanup()
  }
})
