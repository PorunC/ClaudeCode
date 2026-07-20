import { expect, test } from 'bun:test'
import { sdkPermissionRequestHookRuntime } from './sdkPermissionRequestHooks.js'

test('SDK PermissionRequest Hook runtime preserves its layer boundaries', async () => {
  expect(sdkPermissionRequestHookRuntime.resolvePermissionRequest.length).toBe(1)
  expect(Object.isFrozen(sdkPermissionRequestHookRuntime)).toBe(true)

  const [
    applicationSource,
    portSource,
    bootstrapSource,
    permissionBootstrapSource,
    structuredIoSource,
    remoteIoSource,
    printSource,
    mainSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/resolveSdkPermissionRequest.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL(
        '../application/ports/sdkPermissionRequest.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./sdkPermissionRequestHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('./permissionRequestHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../cli/structuredIO.ts', import.meta.url)).text(),
    Bun.file(new URL('../cli/remoteIO.ts', import.meta.url)).text(),
    Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
    Bun.file(new URL('../main.tsx', import.meta.url)).text(),
  ])

  for (const source of [applicationSource, portSource]) {
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/presentation/')
    expect(source).not.toContain('/utils/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  }

  expect(bootstrapSource).toContain(
    '/application/hooks/resolveSdkPermissionRequest.js',
  )
  expect(bootstrapSource).toContain("from './permissionRequestHooks.js'")
  expect(bootstrapSource).not.toContain("from './toolLifecycleHooks.js'")
  expect(bootstrapSource).not.toContain("import('../query.js')")
  expect(bootstrapSource).not.toContain(
    "import('../utils/hooks/execAgentHook.js')",
  )
  expect(bootstrapSource).toContain('persistPermissionUpdates')
  expect(bootstrapSource).toContain('applyPermissionUpdates')
  expect(permissionBootstrapSource).toContain(
    "from './toolLifecycleHooks.js'",
  )
  expect(permissionBootstrapSource).toContain(
    "import('../query/agentHookQuery.js')",
  )
  expect(permissionBootstrapSource).not.toContain("import('../query.js')")
  expect(permissionBootstrapSource).toContain(
    "import('../utils/hooks/execAgentHookCore.js')",
  )

  expect(structuredIoSource).toContain(
    '/application/ports/sdkPermissionRequest.js',
  )
  expect(structuredIoSource).toContain('this.permissionRequestHookRuntime')
  expect(structuredIoSource).toContain('.resolvePermissionRequest({')
  expect(structuredIoSource).not.toContain('/utils/hooks.js')
  expect(structuredIoSource).not.toContain('persistPermissionUpdates')
  expect(structuredIoSource).not.toContain('applyPermissionUpdates')
  expect(structuredIoSource).not.toContain(
    'function executePermissionRequestHooksForSDK',
  )
  expect(remoteIoSource).toContain('permissionRequestHookRuntime')
  expect(printSource).toContain('options.permissionRequestHookRuntime')
  expect(mainSource).toContain('/bootstrap/sdkPermissionRequestHooks.js')
  expect(mainSource).toContain(
    'permissionRequestHookRuntime: sdkPermissionRequestHookRuntime',
  )
})
