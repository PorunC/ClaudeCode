import { describe, expect, test } from 'bun:test'
import {
  mergeWorkspaceSearchMatches,
  parseWorkspaceSearchLine,
  workspaceSearchMatchKey,
  type WorkspaceSearchMatch,
} from './workspaceSearchMatch.js'

function match(
  file: string,
  line: number,
  text = file,
): WorkspaceSearchMatch {
  return { file, line, text }
}

describe('workspace search match Domain rules', () => {
  test('parses ordinary and Windows ripgrep lines', () => {
    expect(parseWorkspaceSearchLine('src/a.ts:12:const a = 1')).toEqual({
      file: 'src/a.ts',
      line: 12,
      text: 'const a = 1',
    })
    expect(
      parseWorkspaceSearchLine('C:\\repo\\a.ts:7:result:text'),
    ).toEqual({
      file: 'C:\\repo\\a.ts',
      line: 7,
      text: 'result:text',
    })
  })

  test('rejects malformed, empty-path, and non-finite lines', () => {
    expect(parseWorkspaceSearchLine('not a match')).toBeNull()
    expect(parseWorkspaceSearchLine(':1:text')).toBeNull()
    expect(
      parseWorkspaceSearchLine(`${'a'.repeat(400)}:${'9'.repeat(400)}:x`),
    ).toBeNull()
  })

  test('keys matches by file and line without text', () => {
    expect(workspaceSearchMatchKey(match('src/a.ts', 3))).toBe(
      'src/a.ts:3',
    )
  })

  test('deduplicates against existing matches but preserves batch duplicates', () => {
    const current = [match('existing.ts', 1)]
    const duplicate = match('fresh.ts', 2, 'first')
    const next = mergeWorkspaceSearchMatches(
      current,
      [
        match('existing.ts', 1, 'changed'),
        duplicate,
        match('fresh.ts', 2, 'second'),
      ],
      10,
    )

    expect(next).toEqual([
      current[0],
      duplicate,
      match('fresh.ts', 2, 'second'),
    ])
  })

  test('preserves identity for an empty batch and caps appended results', () => {
    const current = [match('existing.ts', 1)]
    expect(
      mergeWorkspaceSearchMatches(
        current,
        [match('existing.ts', 1)],
        2,
      ),
    ).toBe(current)
    expect(
      mergeWorkspaceSearchMatches(
        current,
        [match('second.ts', 2), match('third.ts', 3)],
        2,
      ),
    ).toEqual([current[0], match('second.ts', 2)])
  })

  test('has no runtime, UI, filesystem, or network dependencies', async () => {
    const source = await Bun.file(
      new URL('./workspaceSearchMatch.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain("from 'fs")
    expect(source).not.toContain("from 'path")
    expect(source).not.toContain('application/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
  })
})
