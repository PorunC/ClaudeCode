import { expect, test } from 'bun:test'
import { permissionRequestHookRuntime } from './permissionRequestHooks.js'

test('interactive PermissionRequest Hook runtime preserves its layer boundaries', async () => {
  expect(permissionRequestHookRuntime.executePermissionRequestHooks.length).toBe(
    1,
  )
  expect(Object.isFrozen(permissionRequestHookRuntime)).toBe(true)

  const [
    portSource,
    bootstrapSource,
    presentationSource,
    permissionContextSource,
    useCanUseToolSource,
    launcherSource,
    dialogLaunchersSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/ports/permissionRequestHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./permissionRequestHooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../presentation/permissionRequestHookRuntime.tsx',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL(
        '../hooks/toolPermission/PermissionContext.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('../hooks/useCanUseTool.tsx', import.meta.url)).text(),
    Bun.file(new URL('../replLauncher.tsx', import.meta.url)).text(),
    Bun.file(new URL('../dialogLaunchers.tsx', import.meta.url)).text(),
  ])

  expect(portSource).not.toContain('/bootstrap/')
  expect(portSource).not.toContain('/infrastructure/')
  expect(portSource).not.toContain('/presentation/')
  expect(portSource).not.toContain('/utils/')
  expect(portSource).not.toContain('process.')
  expect(portSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain("from './toolLifecycleHooks.js'")
  expect(bootstrapSource).toContain("import('../query.js')")
  expect(bootstrapSource).toContain(
    "import('../utils/hooks/execAgentHook.js')",
  )
  expect(bootstrapSource).toContain('createProductionAgentHookExecutor(')
  expect(bootstrapSource).toContain('Object.freeze({')
  expect(bootstrapSource).not.toContain("from '../utils/hooks.js'")

  expect(presentationSource).toContain(
    '/application/ports/permissionRequestHooks.js',
  )
  expect(presentationSource).not.toContain('/bootstrap/')
  expect(presentationSource).not.toContain('/infrastructure/')
  expect(permissionContextSource).toContain(
    '/application/ports/permissionRequestHooks.js',
  )
  expect(permissionContextSource).toContain(
    'permissionRequestHookRuntime.executePermissionRequestHooks({',
  )
  expect(permissionContextSource).not.toContain('/utils/hooks.js')

  expect(useCanUseToolSource).toContain('usePermissionRequestHookRuntime()')
  expect(useCanUseToolSource).toContain('const $ = _c(4)')
  expect(useCanUseToolSource).toContain(
    '$[0] !== permissionRequestHookRuntime',
  )
  expect(launcherSource).toContain('/bootstrap/permissionRequestHooks.js')
  expect(launcherSource).toContain(
    '/presentation/permissionRequestHookRuntime.js',
  )
  expect(launcherSource).toContain('PermissionRequestHookRuntimeProvider')
  expect(dialogLaunchersSource).toContain(
    '/bootstrap/permissionRequestHooks.js',
  )
  expect(dialogLaunchersSource).toContain(
    '/presentation/permissionRequestHookRuntime.js',
  )
  expect(dialogLaunchersSource).toContain(
    'PermissionRequestHookRuntimeProvider',
  )
})
