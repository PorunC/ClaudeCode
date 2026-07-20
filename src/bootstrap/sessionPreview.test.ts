import { expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import { SessionPreview as CompatibilitySessionPreview } from '../components/SessionPreview.js'
import { renderSync } from '../ink/root.js'
import { SessionPreview as PresentationSessionPreview } from '../presentation/session/SessionPreview.js'
import type { LogOption } from '../types/logs.js'
import { getAllBaseTools } from '../tools.js'
import { getSessionPreviewTools } from './sessionPreview.js'

test('session preview facade preserves its signature and layer boundary', async () => {
  expect(CompatibilitySessionPreview.length).toBe(1)
  expect(PresentationSessionPreview.length).toBe(1)
  expect(CompatibilitySessionPreview).not.toBe(PresentationSessionPreview)
  expect(getSessionPreviewTools).toBe(getAllBaseTools)

  const [facadeSource, presentationSource, selectorSource] =
    await Promise.all([
      Bun.file(
        new URL('../components/SessionPreview.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../presentation/session/SessionPreview.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../presentation/session/LogSelector.tsx', import.meta.url),
      ).text(),
    ])

  expect(facadeSource).not.toContain('sessionStorage')
  expect(facadeSource).toContain('/bootstrap/sessionPreview.js')
  expect(facadeSource).toContain('loadLog={loadSessionPreviewUseCase}')
  expect(facadeSource).toContain('getTools={getSessionPreviewTools}')
  expect(presentationSource).not.toContain('sessionStorage')
  expect(presentationSource).not.toContain('/bootstrap/')
  expect(presentationSource).not.toContain('getAllBaseTools')
  expect(presentationSource).toContain('/application/session/')
  expect(presentationSource).toContain('loadLog(log)?.then(setFullLog)')
  expect(selectorSource).toContain("from './SessionPreview.js'")
  expect(selectorSource).not.toContain('/components/SessionPreview.js')
})

test('session preview resolves tools only when rendered', async () => {
  const events: unknown[] = []
  const log = {
    sessionId: 'session-1',
    messages: [],
    firstPrompt: '',
  } as LogOption
  const output = new PassThrough() as PassThrough & {
    columns: number
    rows: number
  }
  output.columns = 80
  output.rows = 24
  expect(events).toEqual([])
  const instance = renderSync(
    React.createElement(PresentationSessionPreview, {
      log,
      onExit: () => {},
      onSelect: () => {},
      loadLog: () => null,
      getTools: () => {
        events.push(['tools'])
        return []
      },
    }),
    {
      stdout: output as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    },
  )

  try {
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
    expect(events.filter(event => (event as unknown[])[0] === 'tools').length)
      .toBeGreaterThan(0)
  } finally {
    instance.unmount()
    instance.cleanup()
  }
})
