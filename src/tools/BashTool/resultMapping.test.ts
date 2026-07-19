import { describe, expect, test } from 'bun:test'
import { BashTool } from './BashTool.js'
import {
  mapBashResultToToolResultBlockParam,
} from './resultMapping.js'

describe('Bash result mapping', () => {
  test('keeps the Bash tool wired to the extracted mapper', () => {
    expect(BashTool.mapToolResultToToolResultBlockParam).toBe(
      mapBashResultToToolResultBlockParam,
    )
  })

  test('preserves stdout cleanup and interruption text', () => {
    expect(
      mapBashResultToToolResultBlockParam(
        {
          stdout: '\n  \noutput  \n',
          stderr: 'failed ',
          interrupted: true,
        },
        'tool-1',
      ),
    ).toEqual({
      tool_use_id: 'tool-1',
      type: 'tool_result',
      content:
        'output\nfailed\n<error>Command was aborted before completion</error>',
      is_error: true,
    })
  })

  test('preserves structured content without text serialization', () => {
    const content = [{ type: 'text' as const, text: 'structured' }]

    expect(
      mapBashResultToToolResultBlockParam(
        {
          stdout: 'ignored',
          stderr: '',
          interrupted: false,
          structuredContent: content,
        },
        'tool-2',
      ),
    ).toEqual({
      tool_use_id: 'tool-2',
      type: 'tool_result',
      content,
    })
  })
})
