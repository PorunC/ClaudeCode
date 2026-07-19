import { describe, expect, test } from 'bun:test'
import { selectMcpConfigByName } from './configLookup.js'

describe('MCP config lookup rules', () => {
  test('selects enterprise, local, project, and user scopes in precedence order', () => {
    const scopes = {
      enterprise: { shared: 'enterprise' },
      local: { shared: 'local', local: 'local' },
      project: {
        shared: 'project',
        local: 'project',
        project: 'project',
      },
      user: {
        shared: 'user',
        local: 'user',
        project: 'user',
        user: 'user',
      },
    }

    expect(selectMcpConfigByName({ name: 'shared', scopes })).toBe('enterprise')
    expect(selectMcpConfigByName({ name: 'local', scopes })).toBe('local')
    expect(selectMcpConfigByName({ name: 'project', scopes })).toBe('project')
    expect(selectMcpConfigByName({ name: 'user', scopes })).toBe('user')
    expect(selectMcpConfigByName({ name: 'missing', scopes })).toBeNull()
  })
})
