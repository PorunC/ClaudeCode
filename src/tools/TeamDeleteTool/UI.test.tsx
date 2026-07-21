import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  renderToolResultMessage,
  renderToolUseMessage,
} from './UI.js'

test('TeamDelete presentation preserves copy and suppressed results without importing the tool', () => {
  const result = {
    success: true,
    message: 'cleaned',
    team_name: 'research',
  }

  expect(renderToolUseMessage({})).toBe('cleanup team: current')
  expect(renderToolResultMessage(result, [], { verbose: false })).toBeNull()
  expect(
    renderToolResultMessage(JSON.stringify(result), [], { verbose: true }),
  ).toBeNull()

  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
    .split('//# sourceMappingURL', 1)[0]!
  expect(source).not.toContain('TeamDeleteTool.js')
})
