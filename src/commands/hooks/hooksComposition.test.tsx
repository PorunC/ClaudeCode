import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type React from 'react'
import type { HooksConfigCommandRuntime } from '../../application/ports/hooksConfigCommand.js'
import { call as compatibilityCall } from './hooks.js'
import {
  call as presentationCall,
  callWithRuntime,
} from '../../presentation/commands/hooks.js'

function createRuntime() {
  const events: unknown[] = []
  const runtime: HooksConfigCommandRuntime<any> = {
    recordOpen() {
      events.push('open')
    },
    listToolNames(permissionContext) {
      events.push(['tools', permissionContext])
      return ['Bash', 'Read']
    },
  }
  return { runtime, events }
}

function createContext() {
  const permissionContext = { mode: 'default' }
  return {
    permissionContext,
    context: {
      getAppState: () => ({ toolPermissionContext: permissionContext }),
      options: {},
    },
  }
}

test('preserves analytics ordering and projects the tool names for the menu', async () => {
  const { runtime, events } = createRuntime()
  const { context, permissionContext } = createContext()
  const node = await callWithRuntime(runtime, () => {}, context)

  expect((node as React.ReactElement<any>).props.toolNames).toEqual([
    'Bash',
    'Read',
  ])
  expect(events).toEqual(['open', ['tools', permissionContext]])
})

test('keeps the historical facade and requires composition in Presentation', async () => {
  const { runtime } = createRuntime()
  const { context } = createContext()
  const composedContext = {
    ...context,
    options: { hooksConfigCommandRuntime: runtime },
  }

  expect(compatibilityCall.length).toBe(2)
  expect(presentationCall.length).toBe(2)
  expect(await compatibilityCall(() => {}, composedContext as never)).not.toBeNull()
  await expect(presentationCall(() => {}, context)).rejects.toThrow(
    'The /hooks runtime is missing from the command context',
  )
})

test('keeps tool registry and analytics side effects out of Presentation', () => {
  const indexSource = readFileSync(new URL('./index.ts', import.meta.url), 'utf8')
  const viewSource = readFileSync(
    new URL('../../presentation/commands/hooks.tsx', import.meta.url),
    'utf8',
  )
  const facadeSource = readFileSync(new URL('./hooks.tsx', import.meta.url), 'utf8')
  const lazyRuntimeSource = readFileSync(
    new URL('../../bootstrap/lazyHooksConfigCommandRuntime.ts', import.meta.url),
    'utf8',
  )
  const replSource = readFileSync(
    new URL('../../screens/REPL.tsx', import.meta.url),
    'utf8',
  )
  const replLauncherSource = readFileSync(
    new URL('../../replLauncher.tsx', import.meta.url),
    'utf8',
  )
  const dialogLauncherSource = readFileSync(
    new URL('../../dialogLaunchers.tsx', import.meta.url),
    'utf8',
  )

  expect(indexSource).toContain("import('../../presentation/commands/hooks.js')")
  expect(indexSource).not.toContain("import('./hooks.js')")
  for (const forbidden of [
    '/bootstrap/',
    '/services/analytics/',
    '/tools.js',
  ]) {
    expect(viewSource).not.toContain(forbidden)
  }
  expect(facadeSource).toContain('/bootstrap/lazyHooksConfigCommandRuntime.js')
  expect(facadeSource).toContain('/presentation/commands/hooks.js')
  const concreteRuntimePath = './' + 'hooksConfigCommand.js'
  expect(lazyRuntimeSource).toContain(
    `require('${concreteRuntimePath}')`,
  )
  expect(replSource).toContain('hooksConfigCommandRuntime')
  expect(replLauncherSource).toContain(
    'hooksConfigCommandRuntime={lazyHooksConfigCommandRuntime}',
  )
  expect(dialogLauncherSource).toContain(
    'hooksConfigCommandRuntime={lazyHooksConfigCommandRuntime}',
  )
})
