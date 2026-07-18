import { describe, expect, test } from 'bun:test'
import { FileEditTool } from '../../tools/FileEditTool/FileEditTool.js'
import { BASH_TOOL_NAME } from '../../tools/BashTool/toolName.js'
import { EXIT_PLAN_MODE_V2_TOOL_NAME } from '../../tools/ExitPlanModeTool/constants.js'
import { FILE_WRITE_TOOL_NAME } from '../../tools/FileWriteTool/prompt.js'
import { TASK_OUTPUT_TOOL_NAME } from '../../tools/TaskOutputTool/constants.js'
import {
  normalizeToolInput,
  normalizeToolInputForAPI,
} from './toolInputNormalization.js'

const namedTool = (name: string) => ({ name }) as any
const parsedTool = (name: string) =>
  ({ name, inputSchema: { parse: (input: unknown) => input } }) as any

describe('tool input normalization adapter', () => {
  test('normalizes legacy task output parameters', () => {
    expect(
      normalizeToolInput(namedTool(TASK_OUTPUT_TOOL_NAME), {
        agentId: 'agent-1',
        wait_up_to: 2,
      }),
    ).toEqual({ task_id: 'agent-1', block: true, timeout: 2000 })
  })

  test('keeps tool-specific command and file normalization behavior', () => {
    expect(
      normalizeToolInput(parsedTool(BASH_TOOL_NAME), {
        command: 'echo hello',
        description: 'say hello',
      }),
    ).toMatchObject({ command: 'echo hello', description: 'say hello' })

    expect(
      normalizeToolInput(parsedTool(FILE_WRITE_TOOL_NAME), {
        file_path: 'notes.txt',
        content: 'line  \n',
      }),
    ).toMatchObject({ file_path: 'notes.txt', content: 'line\n' })
  })

  test('removes execution-only fields before API projection', () => {
    expect(
      normalizeToolInputForAPI(namedTool(EXIT_PLAN_MODE_V2_TOOL_NAME), {
        plan: 'content',
        planFilePath: '/tmp/plan.md',
        keep: true,
      }),
    ).toEqual({ keep: true })

    expect(
      normalizeToolInputForAPI(namedTool(FileEditTool.name), {
        file_path: '/tmp/file',
        edits: [],
        old_string: 'old',
        new_string: 'new',
        replace_all: false,
      }),
    ).toEqual({ file_path: '/tmp/file', edits: [] })
  })
})
