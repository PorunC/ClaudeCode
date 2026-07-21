import { describe, expect, test } from 'bun:test'
import { BASH_TOOL_NAME } from '../../tools/BashTool/toolName.js'
import { FILE_EDIT_TOOL_NAME } from '../../tools/FileEditTool/constants.js'
import { FILE_READ_TOOL_NAME } from '../../tools/FileReadTool/prompt.js'
import { NOTEBOOK_EDIT_TOOL_NAME } from '../../tools/NotebookEditTool/constants.js'
import {
  buildToolParametersForTelemetry,
  buildToolSpanAttributes,
  getToolFileExtensionForAnalytics,
} from './toolExecutionDetails.js'

describe('tool execution telemetry details', () => {
  test('builds span attributes only for supported safe fields', () => {
    expect(
      buildToolSpanAttributes(FILE_READ_TOOL_NAME, { file_path: '/tmp/a.ts' }),
    ).toEqual({ file_path: '/tmp/a.ts' })
    expect(
      buildToolSpanAttributes(FILE_EDIT_TOOL_NAME, { file_path: '/tmp/a.ts' }),
    ).toEqual({ file_path: '/tmp/a.ts' })
    expect(
      buildToolSpanAttributes(BASH_TOOL_NAME, { command: 'git status' }),
    ).toEqual({ full_command: 'git status' })
    expect(buildToolSpanAttributes('Other', { file_path: '/tmp/a.ts' })).toEqual(
      {},
    )
  })

  test('keeps detailed parameters gated and preserves Bash fields', () => {
    const input = {
      command: 'git status --short',
      timeout: 5000,
      description: 'Inspect changes',
      dangerouslyDisableSandbox: true,
    }

    expect(
      buildToolParametersForTelemetry(BASH_TOOL_NAME, input, false),
    ).toEqual({})
    expect(
      buildToolParametersForTelemetry(BASH_TOOL_NAME, input, true),
    ).toEqual({
      bash_command: 'git',
      full_command: 'git status --short',
      timeout: 5000,
      description: 'Inspect changes',
      dangerouslyDisableSandbox: true,
    })
  })

  test('adds MCP and Skill details only when detailed logging is enabled', () => {
    expect(
      buildToolParametersForTelemetry(
        'mcp__private_server__lookup',
        {},
        true,
      ),
    ).toEqual({
      mcp_server_name: 'private_server',
      mcp_tool_name: 'lookup',
    })
    expect(
      buildToolParametersForTelemetry('Skill', { skill: 'review' }, true),
    ).toEqual({ skill_name: 'review' })
    expect(
      buildToolParametersForTelemetry('mcp__private_server__lookup', {}, false),
    ).toEqual({})
  })

  test('extracts sanitized extensions for file, notebook, and Bash tools', () => {
    expect(
      getToolFileExtensionForAnalytics(FILE_READ_TOOL_NAME, {
        file_path: '/tmp/index.TS',
      }),
    ).toBe('ts')
    expect(
      getToolFileExtensionForAnalytics(NOTEBOOK_EDIT_TOOL_NAME, {
        notebook_path: '/tmp/demo.ipynb',
      }),
    ).toBe('ipynb')
    expect(
      getToolFileExtensionForAnalytics(BASH_TOOL_NAME, {
        command: 'cat src/main.ts && rg foo README.md',
      }),
    ).toBe('ts,md')
    expect(getToolFileExtensionForAnalytics('Other', {})).toBeUndefined()
  })
})
