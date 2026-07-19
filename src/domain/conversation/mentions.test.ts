import { describe, expect, test } from 'bun:test'
import {
  extractAgentMentions,
  extractAtMentionedFiles,
  extractMcpResourceMentions,
  parseAtMentionedFileLines,
} from './mentions.js'

describe('conversation mention rules', () => {
  test('extracts quoted files before unquoted files and preserves first occurrence', () => {
    expect(
      extractAtMentionedFiles(
        'read @plain.ts then @"dir/file with spaces.ts" and @plain.ts',
      ),
    ).toEqual(['dir/file with spaces.ts', 'plain.ts'])
    expect(extractAtMentionedFiles('embedded@file.ts')).toEqual([])
  })

  test('keeps agent autocomplete entries out of quoted file mentions', () => {
    expect(
      extractAtMentionedFiles(
        'ask @"code-reviewer (agent)" about @"src/main.ts"',
      ),
    ).toEqual(['src/main.ts'])
    expect(
      extractAgentMentions(
        'ask @"code-reviewer (agent)" and @agent-plugin:reviewer twice @agent-plugin:reviewer',
      ),
    ).toEqual(['code-reviewer', 'agent-plugin:reviewer'])
  })

  test('extracts unique MCP resource mentions in input order', () => {
    expect(
      extractMcpResourceMentions(
        'open @docs:resource/guide then @issues:item/1 and @docs:resource/guide',
      ),
    ).toEqual(['docs:resource/guide', 'issues:item/1'])
    expect(extractMcpResourceMentions('plain @file.ts')).toEqual([])
  })

  test('parses line ranges and strips non-line fragments', () => {
    expect(parseAtMentionedFileLines('src/main.ts#L10-20')).toEqual({
      filename: 'src/main.ts',
      lineStart: 10,
      lineEnd: 20,
    })
    expect(parseAtMentionedFileLines('src/main.ts#L10')).toEqual({
      filename: 'src/main.ts',
      lineStart: 10,
      lineEnd: 10,
    })
    expect(parseAtMentionedFileLines('README.md#usage')).toEqual({
      filename: 'README.md',
      lineStart: undefined,
      lineEnd: undefined,
    })
    expect(parseAtMentionedFileLines('#L10')).toEqual({ filename: '#L10' })
  })
})
