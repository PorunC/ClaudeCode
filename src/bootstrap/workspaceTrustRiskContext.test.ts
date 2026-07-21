import { expect, test } from 'bun:test'
import { TrustDialog as legacyTrustDialog } from '../components/TrustDialog/TrustDialog.js'
import { TrustDialog as presentationTrustDialog } from '../presentation/permissions/TrustDialog.js'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import {
  hasAcceptedWorkspaceTrust,
  prepareWorkspaceTrustDialogContext,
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
  expect(bootstrapSource).toContain("from '../utils/fsOperations.js'")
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
  expect(bootstrapSource).toContain('getFsImplementation().cwd()')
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
  expect(prepareWorkspaceTrustDialogContext.length).toBe(1)
})

test('preserves the legacy TrustDialog function identity', () => {
  expect(legacyTrustDialog).toBe(presentationTrustDialog)
})

test('injects prepared workspace trust values into the dialog', async () => {
  const [componentWithMap, entrypointWithMap] = await Promise.all([
    Bun.file(
      new URL(
        '../presentation/permissions/TrustDialog.tsx',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
  ])
  const componentSource = componentWithMap.split(
    '//# sourceMappingURL=',
  )[0]!
  const entrypointSource = entrypointWithMap.split(
    '//# sourceMappingURL=',
  )[0]!
  const normalizedComponentSource = componentSource.replace(/\s+/g, ' ')

  expect(componentSource).toContain('WorkspaceTrustRiskContext')
  expect(componentSource).toContain('consent.recordShown(riskContext)')
  expect(componentSource).toContain(
    'consent.accept(riskContext, onDone)',
  )
  expect(componentSource).toContain('{workspacePath}')
  expect(normalizedComponentSource).toContain(
    'Quick safety check: Is this a project you created or one you trust? (Like your own code, a well-known open source project, or work from your team). If not, take a moment to review what{"\'"}s in this folder first.',
  )
  expect(normalizedComponentSource).toContain(
    'Claude Code{"\'"}ll be able to read, edit, and execute files here.',
  )
  expect(normalizedComponentSource).toContain(
    "label: 'Yes, I trust this folder', value: 'enable_all'",
  )
  expect(normalizedComponentSource).toContain(
    "label: 'No, exit', value: 'exit'",
  )
  expect(normalizedComponentSource).toContain(
    'url="https://code.claude.com/docs/en/security"',
  )
  expect(normalizedComponentSource).toContain(
    'Enter to confirm · Esc to cancel',
  )
  for (const directRuntimeDependency of [
    'getMcpConfigsByScope',
    'getHooksSources',
    'getBashPermissionSources',
    'BASH_TOOL_NAME',
    'checkHasTrustDialogAccepted',
    'getCwd',
    'getFsImplementation',
    "from 'os'",
    'commands?:',
  ]) {
    expect(componentSource).not.toContain(directRuntimeDependency)
  }

  expect(entrypointSource).toContain(
    "import('./bootstrap/workspaceTrustRiskContext.js')",
  )
  expect(entrypointSource).toContain('hasAcceptedWorkspaceTrust()')
  expect(entrypointSource).toContain(
    'prepareWorkspaceTrustDialogContext(commands)',
  )
  expect(entrypointSource).toContain('riskContext={riskContext}')
  expect(entrypointSource).toContain('workspacePath={workspacePath}')
  expect(entrypointSource.indexOf('hasAcceptedWorkspaceTrust()')).toBeLessThan(
    entrypointSource.indexOf(
      'prepareWorkspaceTrustDialogContext(commands)',
    ),
  )
  expect(entrypointSource.indexOf('hasAcceptedWorkspaceTrust()')).toBeLessThan(
    entrypointSource.indexOf(
      "import('./presentation/permissions/TrustDialog.js')",
    ),
  )
})
