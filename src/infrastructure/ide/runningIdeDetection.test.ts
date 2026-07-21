import { describe, expect, test } from 'bun:test'
import {
  createRunningIdeDetectionRuntime,
  detectIdeTypesFromProcessOutput,
} from './runningIdeDetection.js'

describe('running IDE process matching', () => {
  test('matches macOS process names case-sensitively in catalog order', () => {
    expect(
      detectIdeTypesFromProcessOutput(
        'macos',
        'Cursor Helper\nIntelliJ IDEA\nAndroid Studio',
      ),
    ).toEqual(['cursor', 'intellij', 'androidstudio'])
    expect(detectIdeTypesFromProcessOutput('macos', 'cursor helper')).toEqual(
      [],
    )
  })

  test('matches Windows executable names case-insensitively', () => {
    expect(
      detectIdeTypesFromProcessOutput(
        'windows',
        'CURSOR.EXE\nAQUA64.EXE\nSTUDIO64.EXE',
      ),
    ).toEqual(['cursor', 'aqua', 'androidstudio'])
  })

  test('disambiguates Linux VS Code from Cursor and AppCode', () => {
    expect(detectIdeTypesFromProcessOutput('linux', '/usr/bin/code')).toEqual([
      'vscode',
    ])
    expect(
      detectIdeTypesFromProcessOutput(
        'linux',
        '/opt/cursor cursor\n/usr/bin/code',
      ),
    ).toEqual(['cursor'])
    expect(
      detectIdeTypesFromProcessOutput('linux', '/opt/appcode/bin/appcode'),
    ).toEqual(['appcode'])
  })

  test('preserves intentionally disabled platform keywords', () => {
    expect(
      detectIdeTypesFromProcessOutput('linux', 'aqua gateway fleet'),
    ).toEqual([])
    expect(
      detectIdeTypesFromProcessOutput('unknown', 'Cursor Helper code.exe'),
    ).toEqual([])
  })
})

describe('running IDE detection cache', () => {
  test('caches the result array until explicitly reset', async () => {
    let stdout = '/usr/bin/code'
    let reads = 0
    const runtime = createRunningIdeDetectionRuntime({
      getPlatform: () => 'linux',
      readProcessList: async () => {
        reads++
        return stdout
      },
      reportError: () => {},
    })

    const first = await runtime.detectRunningIDEs()
    stdout = '/opt/cursor cursor'
    const cached = await runtime.detectRunningIDEsCached()

    expect(first).toEqual(['vscode'])
    expect(cached).toBe(first)
    expect(reads).toBe(1)

    runtime.resetDetectRunningIDEs()
    expect(await runtime.detectRunningIDEsCached()).toEqual(['cursor'])
    expect(reads).toBe(2)
  })

  test('reports and caches empty results after process read failures', async () => {
    const error = new Error('process list failed')
    const reported: unknown[] = []
    let reads = 0
    const runtime = createRunningIdeDetectionRuntime({
      getPlatform: () => 'linux',
      readProcessList: async () => {
        reads++
        throw error
      },
      reportError: value => reported.push(value),
    })

    const first = await runtime.detectRunningIDEsCached()
    const cached = await runtime.detectRunningIDEsCached()

    expect(first).toEqual([])
    expect(cached).toBe(first)
    expect(reads).toBe(1)
    expect(reported).toEqual([error])
  })
})
