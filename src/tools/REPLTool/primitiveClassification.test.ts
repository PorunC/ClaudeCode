import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { findToolByName, type Tool } from '../../Tool.js'
import { getToolSearchOrReadInfo } from '../../utils/collapseReadSearch.js'
import { classifyReplPrimitiveTool } from './primitiveClassification.js'
import { getReplPrimitiveTools } from './primitiveTools.js'

describe('REPL primitive classification', () => {
  test('matches the established primitive Tool classifiers', () => {
    const cases: Array<[string, unknown]> = [
      ['Read', { file_path: '/tmp/a' }],
      ['Glob', { pattern: '*.ts' }],
      ['Grep', { pattern: 'TODO' }],
      ['Bash', { command: 'ls src' }],
      ['Bash', { command: 'npm test' }],
      ['Write', { file_path: '/tmp/a', content: 'x' }],
      ['Agent', { prompt: 'inspect' }],
      ['Unknown', {}],
    ]

    for (const [name, input] of cases) {
      const tool = findToolByName(getReplPrimitiveTools(), name)
      const expected = tool?.isSearchOrReadCommand
        ? tool.isSearchOrReadCommand(input as Record<string, unknown>)
        : null

      expect(classifyReplPrimitiveTool(name, input)).toEqual(expected)
    }
  })

  test('keeps a supplied Tool authoritative over the REPL fallback', () => {
    const supplied = {
      name: 'Read',
      isSearchOrReadCommand: () => ({
        isSearch: false,
        isRead: false,
        isList: false,
      }),
    } as unknown as Tool

    expect(getToolSearchOrReadInfo('Read', {}, [supplied])).toMatchObject({
      isCollapsible: false,
      isSearch: false,
      isRead: false,
      isList: false,
    })
    expect(getToolSearchOrReadInfo('Read', {}, [])).toMatchObject({
      isCollapsible: true,
      isSearch: false,
      isRead: true,
      isList: false,
    })
  })

  test('keeps collapse classification independent from Tool singletons', () => {
    const source = readFileSync(
      new URL('../../utils/collapseReadSearch.ts', import.meta.url),
      'utf8',
    )

    expect(source).toContain("from '../tools/REPLTool/primitiveClassification.js'")
    expect(source).not.toContain("from '../tools/REPLTool/primitiveTools.js'")
  })
})
