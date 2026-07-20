import { expect, test } from 'bun:test'
import {
  hasPermissionsToUseTool,
  headlessPermissionRequestHookRuntime,
  permissionRequestHookRuntime,
} from './permissionRequestHooks.js'

const permissionCheckerConsumers = [
  '../cli/print.ts',
  '../cli/structuredIO.ts',
  '../entrypoints/mcp.ts',
  '../hooks/toolPermission/handlers/interactiveHandler.ts',
  '../hooks/useCanUseTool.tsx',
  '../utils/processUserInput/processSlashCommand.tsx',
  '../utils/promptShellExecution.ts',
  '../utils/swarm/inProcessRunner.ts',
] as const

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
    agentHookCoreSource,
    agentHookFacadeSource,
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
    Bun.file(
      new URL('../utils/hooks/execAgentHookCore.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../utils/hooks/execAgentHook.ts', import.meta.url)).text(),
  ])

  expect(portSource).not.toContain('/bootstrap/')
  expect(portSource).not.toContain('/infrastructure/')
  expect(portSource).not.toContain('/presentation/')
  expect(portSource).not.toContain('/utils/')
  expect(portSource).not.toContain('process.')
  expect(portSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain("from './toolLifecycleHooks.js'")
  expect(bootstrapSource).toContain(
    "import('../query/agentHookQuery.js')",
  )
  expect(bootstrapSource).not.toContain("import('../query.js')")
  expect(bootstrapSource).toContain(
    "import('../utils/hooks/execAgentHookCore.js')",
  )
  expect(bootstrapSource).not.toContain(
    "import('../utils/hooks/execAgentHook.js')",
  )
  expect(bootstrapSource).toContain('createProductionAgentHookExecutor(')
  expect(bootstrapSource).toContain(
    'module.createAgentHookExecutor(query, hasPermissionsToUseTool)',
  )
  expect(bootstrapSource).toContain('Object.freeze({')
  expect(bootstrapSource).not.toContain("from '../utils/hooks.js'")
  expect(agentHookCoreSource).not.toContain('permissionRequestHooks.js')
  expect(agentHookFacadeSource).toContain(
    "'../../bootstrap/permissionRequestHooks.js'",
  )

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

test('headless permission checking is composed by the PermissionRequest owner', async () => {
  const compatibility = await import('../utils/permissions/permissions.js')
  expect(
    headlessPermissionRequestHookRuntime.resolvePermissionRequest.length,
  ).toBe(1)
  expect(Object.isFrozen(headlessPermissionRequestHookRuntime)).toBe(true)
  expect(hasPermissionsToUseTool.length).toBe(5)
  expect(compatibility.hasPermissionsToUseTool.length).toBe(5)
  expect(compatibility.createHasPermissionsToUseTool.length).toBe(1)

  const [coreSource, resolverSource, bootstrapSource, ...consumerSources] =
    await Promise.all([
      Bun.file(
        new URL('../utils/permissions/permissionRuntime.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL(
          '../application/permissions/resolveHeadlessPermissionRequest.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./permissionRequestHooks.ts', import.meta.url)).text(),
      ...permissionCheckerConsumers.map(path =>
        Bun.file(new URL(path, import.meta.url)).text(),
      ),
    ])

  const coreImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    coreSource,
  )
  expect(
    coreImports.some(imported => imported.path === '../hooks.js'),
  ).toBe(false)
  expect(coreSource).toContain('loadHeadlessPermissionRequestRuntime')
  expect(coreSource).not.toContain(
    "'../../bootstrap/permissionRequestHooks.js'",
  )
  expect(resolverSource).not.toContain('/bootstrap/')
  expect(resolverSource).not.toContain('/infrastructure/')
  expect(resolverSource).not.toContain('/presentation/')
  expect(resolverSource).not.toContain('/utils/')
  expect(resolverSource).not.toContain('process.')
  expect(resolverSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain(
    'createHeadlessPermissionRequestResolver',
  )
  expect(bootstrapSource).toContain('createHasPermissionsToUseTool(')
  expect(bootstrapSource).toContain('headlessPermissionRequestHookRuntime')

  for (const source of consumerSources) {
    const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)
    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === 'src/bootstrap/permissionRequestHooks.js',
      ),
    ).toBe(true)
    expect(
      imports.some(imported =>
        imported.path.endsWith('/permissions/permissions.js'),
      ),
    ).toBe(false)
  }
})
