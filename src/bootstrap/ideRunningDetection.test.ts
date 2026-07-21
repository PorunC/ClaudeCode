import { expect, test } from 'bun:test'
import {
  detectRunningIDEs,
  detectRunningIDEsCached,
  resetDetectRunningIDEs,
} from './ideRunningDetection.js'
import {
  detectRunningIDEs as infrastructureDetect,
  detectRunningIDEsCached as infrastructureDetectCached,
  resetDetectRunningIDEs as infrastructureReset,
} from '../infrastructure/ide/runningIdeDetection.js'
import {
  detectRunningIDEs as compatibilityDetect,
  detectRunningIDEsCached as compatibilityDetectCached,
  resetDetectRunningIDEs as compatibilityReset,
} from '../utils/ide.js'

test('preserves running IDE detection identities across composition facades', () => {
  expect(detectRunningIDEs).toBe(infrastructureDetect)
  expect(detectRunningIDEsCached).toBe(infrastructureDetectCached)
  expect(resetDetectRunningIDEs).toBe(infrastructureReset)
  expect(compatibilityDetect).toBe(infrastructureDetect)
  expect(compatibilityDetectCached).toBe(infrastructureDetectCached)
  expect(compatibilityReset).toBe(infrastructureReset)
})

test('keeps process detection details out of callers and compatibility', async () => {
  const [compatibility, command, tips] = await Promise.all([
    Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
    Bun.file(new URL('../commands/ide/ide.tsx', import.meta.url)).text(),
    Bun.file(new URL('../services/tips/tipRegistry.ts', import.meta.url)).text(),
  ])

  expect(compatibility).toContain('/bootstrap/ideRunningDetection.js')
  expect(compatibility).not.toContain('ideProcessDetectionConfigs')
  expect(compatibility).not.toContain('cachedRunningIDEs')
  expect(compatibility).not.toContain('tasklist | findstr')
  expect(command).toContain('/bootstrap/ideRunningDetection.js')
  expect(tips).toContain('/bootstrap/ideRunningDetection.js')
})
