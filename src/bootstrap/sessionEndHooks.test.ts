import { expect, test } from 'bun:test'
import { executeSessionEndHooks } from './sessionEndHooks.js'

test('SessionEnd Hook facade preserves signature and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeSessionEndHooks).toBe(executeSessionEndHooks)
  expect(executeSessionEndHooks.length).toBe(2)

  const [
    domainSource,
    applicationSource,
    infrastructureSource,
    bootstrapSource,
    facadeSource,
    clearCommandSource,
    replSource,
  ] = await Promise.all([
    Bun.file(new URL('../domain/hooks/sessionEnd.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../application/hooks/runSessionEndHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL('../infrastructure/terminal/stderr.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./sessionEndHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../commands/clear/conversation.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../screens/REPL.tsx', import.meta.url)).text(),
  ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(applicationSource).toContain('/domain/hooks/sessionEnd.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(infrastructureSource).toContain('process.stderr.write(message)')
  expect(infrastructureSource).not.toContain('/application/')
  expect(infrastructureSource).not.toContain('/bootstrap/')

  expect(bootstrapSource).toContain(
    '/application/hooks/runSessionEndHooks.js',
  )
  expect(bootstrapSource).toContain('/infrastructure/terminal/stderr.js')
  expect(bootstrapSource).toContain('/utils/hooks/sessionHooks.js')
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain("from './sessionEndHookTimeout.js'")

  expect(facadeSource).toContain("from '../bootstrap/sessionEndHooks.js'")
  expect(facadeSource).not.toContain(
    'export async function executeSessionEndHooks(',
  )
  expect(facadeSource).not.toContain('SessionEndHookInput')
  expect(facadeSource).not.toContain('process.stderr.write(')

  const clearCommandImport = clearCommandSource
    .split('\n')
    .find(line => line.includes('sessionEndHooks.js'))
  const replImport = replSource
    .split('\n')
    .find(line => line.includes('sessionEndHooks.js'))
  expect(clearCommandImport).toContain('../../bootstrap/')
  expect(clearCommandImport).not.toContain('../../utils/')
  expect(replImport).toContain('../bootstrap/')
  expect(replImport).not.toContain('../utils/')
})
