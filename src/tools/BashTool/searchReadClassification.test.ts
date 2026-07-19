import { describe, expect, test } from 'bun:test'
import { z } from 'zod/v4'
import { getMaxBashTimeoutMs } from '../../utils/timeouts.js'
import { BashTool, isSearchOrReadBashCommand } from './BashTool.js'
import {
  getBashInputSchema,
  isBackgroundTasksDisabled,
} from './inputSchema.js'
import {
  classifyBashToolInput,
  isSearchOrReadBashCommand as classifyCommand,
} from './searchReadClassification.js'

describe('Bash search/read classification', () => {
  test('preserves the BashTool input schema and historical export', () => {
    expect(BashTool.inputSchema).toBe(getBashInputSchema())
    expect(isSearchOrReadBashCommand).toBe(classifyCommand)

    const parsed = getBashInputSchema().safeParse({
      command: 'rg TODO',
      timeout: '1000',
      dangerouslyDisableSandbox: 'false',
    })
    expect(parsed).toMatchObject({
      success: true,
      data: {
        command: 'rg TODO',
        timeout: 1000,
        dangerouslyDisableSandbox: false,
      },
    })
    expect(
      getBashInputSchema().safeParse({
        command: 'rg TODO',
        _simulatedSedEdit: { filePath: '/tmp/a', newContent: 'x' },
      }).success,
    ).toBe(false)
    expect(
      getBashInputSchema().safeParse({
        command: 'rg TODO',
        run_in_background: true,
      }).success,
    ).toBe(!isBackgroundTasksDisabled)
  })

  test('preserves the model-facing input descriptions', () => {
    const schema = z.toJSONSchema(getBashInputSchema()) as {
      properties?: Record<string, { description?: string }>
    }

    expect(schema.properties?.timeout?.description).toBe(
      `Optional timeout in milliseconds (max ${getMaxBashTimeoutMs()})`,
    )
    expect(schema.properties?.description?.description).toContain(
      '- npm install → "Install package dependencies"',
    )
  })

  test('classifies compound commands without changing list/read semantics', () => {
    expect(classifyCommand('rg TODO | head -20')).toEqual({
      isSearch: true,
      isRead: true,
      isList: false,
    })
    expect(classifyCommand('ls src && echo done && tree test')).toEqual({
      isSearch: false,
      isRead: false,
      isList: true,
    })
    expect(classifyCommand('cat input > output')).toEqual({
      isSearch: false,
      isRead: true,
      isList: false,
    })
    expect(classifyCommand('cat file && npm test')).toEqual({
      isSearch: false,
      isRead: false,
      isList: false,
    })
    expect(classifyCommand('echo done')).toEqual({
      isSearch: false,
      isRead: false,
      isList: false,
    })
  })

  test('validates tool input before classifying it', () => {
    expect(classifyBashToolInput({ command: 'cat file' })).toEqual({
      isSearch: false,
      isRead: true,
      isList: false,
    })
    expect(
      classifyBashToolInput({ command: 'cat file', unexpected: true }),
    ).toEqual({
      isSearch: false,
      isRead: false,
      isList: false,
    })
  })
})
