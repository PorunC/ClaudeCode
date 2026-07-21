import { describe, expect, test } from 'bun:test'
import { isValidElement, type ReactElement } from 'react'
import type { ToolPermissionContext, Tools, ToolUseContext } from '../../Tool.js'
import { createAgentsCommandCall } from './agents.js'
import agentsCommand from './index.js'

describe('agents command composition', () => {
  test('resolves tools through the injected command dependency', async () => {
    const permissionContext = {} as ToolPermissionContext
    const tools = [{ name: 'injected' }] as Tools
    let receivedPermissionContext: ToolPermissionContext | undefined
    const call = createAgentsCommandCall(context => {
      receivedPermissionContext = context
      return tools
    })

    const result = await call(
      () => {},
      {
        getAppState: () => ({ toolPermissionContext: permissionContext }),
      } as unknown as ToolUseContext,
      '',
    )

    expect(receivedPermissionContext).toBe(permissionContext)
    expect(isValidElement(result)).toBe(true)
    expect((result as ReactElement<{ tools: Tools }>).props.tools).toBe(tools)
  })

  test('requires the command registry loader to be composed', async () => {
    await expect(agentsCommand.load()).rejects.toThrow(
      'Agents command runtime was not configured',
    )
  })

  test('keeps loading lazy while Bootstrap supplies the production resolver', () => {
    const indexSource = Bun.file(
      new URL('./index.ts', import.meta.url),
    ).text()
    const implementationSource = Bun.file(
      new URL('./agents.tsx', import.meta.url),
    ).text()
    const bootstrapSource = Bun.file(
      new URL('../../bootstrap/commandLoaders.ts', import.meta.url),
    ).text()

    return Promise.all([indexSource, implementationSource, bootstrapSource]).then(
      ([index, implementation, bootstrap]) => {
        const indexImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
          index,
        )
        const implementationImports = new Bun.Transpiler({
          loader: 'tsx',
        }).scanImports(implementation)

        expect(
          indexImports.some(
            imported =>
              imported.kind === 'dynamic-import' &&
              imported.path === './agents.js',
          ),
        ).toBe(false)
        expect(
          implementationImports.some(
            imported =>
              imported.kind === 'import-statement' &&
              imported.path === '../../tools.js',
          ),
        ).toBe(false)
        expect(
          implementationImports.some(
            imported =>
              imported.kind === 'dynamic-import' &&
              imported.path === '../../tools.js',
          ),
        ).toBe(true)
        expect(bootstrap).toContain('configureAgentsCommandLoader(async () => {')
        expect(bootstrap).toContain(
          "await import('../commands/agents/agents.js')",
        )
        expect(bootstrap).toContain('createAgentsCommandCall(getTools)')
      },
    )
  })
})
