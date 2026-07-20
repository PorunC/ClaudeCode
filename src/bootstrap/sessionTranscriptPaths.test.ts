import { expect, test } from 'bun:test'
import {
  getTranscriptPath as compatibilityGetTranscriptPath,
  getTranscriptPathForSession as compatibilityGetTranscriptPathForSession,
} from '../utils/sessionStorage.js'
import {
  getTranscriptPath,
  getTranscriptPathForSession,
} from './sessionTranscriptPaths.js'

test('transcript path facades preserve signatures and boundaries', async () => {
  expect(getTranscriptPath.length).toBe(0)
  expect(getTranscriptPathForSession.length).toBe(1)
  expect(compatibilityGetTranscriptPath).toBe(getTranscriptPath)
  expect(compatibilityGetTranscriptPathForSession).toBe(
    getTranscriptPathForSession,
  )

  const [bootstrapSource, infrastructureSource] = await Promise.all([
    Bun.file(new URL('./sessionTranscriptPaths.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../infrastructure/session/sessionPaths.ts', import.meta.url),
    ).text(),
  ])

  expect(bootstrapSource).not.toContain('sessionStorage')
  expect(bootstrapSource).toContain('/infrastructure/session/sessionPaths.js')
  expect(infrastructureSource).not.toContain('/bootstrap/')
})
