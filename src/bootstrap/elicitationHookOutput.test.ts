import { expect, test } from 'bun:test'
import { parseElicitationHookOutput } from './elicitationHookOutput.js'

test('elicitation output composition preserves protocol and boundaries', async () => {
  expect(parseElicitationHookOutput.length).toBe(2)
  expect(
    parseElicitationHookOutput(
      {
        command: 'hook.sh',
        succeeded: true,
        output:
          '{"hookSpecificOutput":{"hookEventName":"Elicitation","action":"accept","content":{"answer":42}}}',
        blocked: false,
      },
      'Elicitation',
    ),
  ).toEqual({
    response: { action: 'accept', content: { answer: 42 } },
  })
  expect(
    parseElicitationHookOutput(
      {
        command: 'hook.sh',
        succeeded: true,
        output:
          '{"hookSpecificOutput":{"hookEventName":"ElicitationResult","action":"decline"}}',
        blocked: false,
      },
      'ElicitationResult',
    ),
  ).toEqual({
    response: { action: 'decline', content: undefined },
    blockingError: {
      blockingError: 'Elicitation result blocked by hook',
      command: 'hook.sh',
    },
  })
  expect(
    parseElicitationHookOutput(
      {
        command: 'hook.sh',
        succeeded: true,
        output: '{bad',
        blocked: false,
      },
      'Elicitation',
    ),
  ).toEqual({})

  const [
    applicationSource,
    bootstrapSource,
    executionBootstrapSource,
    hooksSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/parseElicitationHookOutput.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./elicitationHookOutput.ts', import.meta.url)).text(),
    Bun.file(new URL('./elicitationHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).toContain('/domain/hooks/hookOutputInterpretation.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('hookJSONOutputSchema')
  expect(applicationSource).not.toContain('JSON.parse')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/parseElicitationHookOutput.js')
  expect(bootstrapSource).toContain("from '../types/hooks.js'")
  expect(bootstrapSource).toContain('JSON.parse(json)')
  expect(executionBootstrapSource).toContain(
    "from './elicitationHookOutput.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/elicitationHookOutput.js'",
  )
  expect(hooksSource).not.toContain('function parseElicitationHookOutput(')
  expect(hooksSource).not.toContain('hookJSONOutputSchema')
  expect(hooksSource).not.toContain('JSON.parse(')
  expect(hooksSource).not.toContain('parseElicitationHookOutput(')
})
