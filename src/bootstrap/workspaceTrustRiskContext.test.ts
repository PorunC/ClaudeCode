import { expect, test } from 'bun:test'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import {
  hasAcceptedWorkspaceTrust,
  queryWorkspaceTrustRiskContext,
} from './workspaceTrustRiskContext.js'

test('binds workspace trust risk readers at Bootstrap', async () => {
  const [bootstrapSource, applicationSource] = await Promise.all([
    Bun.file(
      new URL('./workspaceTrustRiskContext.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL(
        '../application/permissions/workspaceTrustRiskContext.ts',
        import.meta.url,
      ),
    ).text(),
  ])

  expect(bootstrapSource).toContain(
    '/application/permissions/workspaceTrustRiskContext.js',
  )
  expect(bootstrapSource).toContain(
    '/infrastructure/mcp/configScopes.js',
  )
  expect(bootstrapSource).toContain(
    '/infrastructure/permissions/workspaceTrustRiskSources.js',
  )
  expect(bootstrapSource).toContain("from '../utils/config.js'")
  expect(bootstrapSource).toContain("from '../utils/cwd.js'")
  expect(bootstrapSource).toContain("from '../tools/BashTool/toolName.js'")
  expect(bootstrapSource).toContain("getMcpConfigsByScope('project')")
  for (const reader of [
    'getHooksSources()',
    'getBashPermissionSources()',
    'getApiKeyHelperSources()',
    'getAwsCommandsSources()',
    'getGcpCommandsSources()',
    'getOtelHeadersHelperSources()',
    'getDangerousEnvVarsSources()',
  ]) {
    expect(bootstrapSource).toContain(reader)
  }
  expect(bootstrapSource).toContain('bashToolName: BASH_TOOL_NAME')
  expect(bootstrapSource).toContain('homedir() === getCwd()')
  expect(bootstrapSource).not.toContain(
    '/components/TrustDialog/TrustDialog.js',
  )
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/config.js')
  expect(applicationSource).not.toContain('process.env')
})

test('preserves the established trust reader identity', () => {
  expect(hasAcceptedWorkspaceTrust).toBe(checkHasTrustDialogAccepted)
  expect(hasAcceptedWorkspaceTrust.length).toBe(0)
  expect(queryWorkspaceTrustRiskContext.length).toBe(1)
})
