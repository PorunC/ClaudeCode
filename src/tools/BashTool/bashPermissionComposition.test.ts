import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { getEmptyToolPermissionContext } from '../../Tool.js'
import { bashToolCheckPermission } from './bashPermissions.js'

describe('Bash permission composition', () => {
  test('uses the injected read-only checker', () => {
    const input = { command: 'echo test' }
    const permissionContext = getEmptyToolPermissionContext()

    const allowed = bashToolCheckPermission(
      input,
      permissionContext,
      undefined,
      undefined,
      () => true,
    )
    const passthrough = bashToolCheckPermission(
      input,
      permissionContext,
      undefined,
      undefined,
      () => false,
    )

    expect(allowed.behavior).toBe('allow')
    expect(passthrough.behavior).toBe('passthrough')
  })

  test('permission helpers do not import the BashTool singleton', () => {
    const helperFiles = [
      'bashCommandHelpers.ts',
      'bashPermissions.ts',
      'commandNormalization.ts',
      'modeValidation.ts',
      'pathValidation.ts',
      'readOnlyValidation.ts',
    ]

    for (const helperFile of helperFiles) {
      const source = readFileSync(new URL(helperFile, import.meta.url), 'utf8')
      expect(source).not.toContain("from './BashTool.js'")
    }
  })

  test('permission orchestration does not statically import sandbox policy', () => {
    const source = readFileSync(
      new URL('bashPermissions.ts', import.meta.url),
      'utf8',
    )
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './shouldUseSandbox.js',
      ),
    ).toBe(false)
  })

  test('legacy permission exports preserve normalization identities', async () => {
    const legacy = await import('./bashPermissions.js')
    const normalization = await import('./commandNormalization.js')

    expect(legacy.stripSafeWrappers).toBe(normalization.stripSafeWrappers)
    expect(legacy.isNormalizedGitCommand).toBe(
      normalization.isNormalizedGitCommand,
    )
    expect(legacy.isNormalizedCdCommand).toBe(
      normalization.isNormalizedCdCommand,
    )
    expect(legacy.commandHasAnyCd).toBe(normalization.commandHasAnyCd)
    expect(legacy.BINARY_HIJACK_VARS).toBe(
      normalization.BINARY_HIJACK_VARS,
    )
    expect(legacy.stripAllLeadingEnvVars).toBe(
      normalization.stripAllLeadingEnvVars,
    )
  })

  test('validation helpers import the normalization owner directly', () => {
    for (const helperFile of ['pathValidation.ts', 'readOnlyValidation.ts']) {
      const source = readFileSync(new URL(helperFile, import.meta.url), 'utf8')
      const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

      expect(
        imports.some(
          imported =>
            imported.kind === 'import-statement' &&
            imported.path === './bashPermissions.js',
        ),
      ).toBe(false)
    }
  })

  test('Bash and sandbox policy do not import permission orchestration', () => {
    for (const helperFile of [
      'bashCommandHelpers.ts',
      'bashPermissions.ts',
      'shouldUseSandbox.ts',
    ]) {
      const source = readFileSync(new URL(helperFile, import.meta.url), 'utf8')
      const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

      expect(
        imports.some(
          imported =>
            imported.kind === 'import-statement' &&
            imported.path === '../../utils/permissions/permissions.js',
        ),
      ).toBe(false)
    }

    const sandboxSource = readFileSync(
      new URL('shouldUseSandbox.ts', import.meta.url),
      'utf8',
    )
    const sandboxImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      sandboxSource,
    )
    expect(
      sandboxImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './bashPermissions.js',
      ),
    ).toBe(false)
  })
})
