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
})
