import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { renderToolUseMessage } from './UI.js'

test('TeamCreate tool-use presentation preserves copy without importing the tool', () => {
  expect(renderToolUseMessage({ team_name: 'research' })).toBe(
    'create team: research',
  )
  expect(renderToolUseMessage({})).toBe('create team: undefined')

  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
    .split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('TeamCreateTool.js')
})
