import { expect, test } from 'bun:test'
import { parseHookOutput, parseHttpHookOutput } from './hookOutputParsing.js'

test('hook output parser composition preserves behavior and boundaries', async () => {
  expect(parseHookOutput.length).toBe(1)
  expect(parseHttpHookOutput.length).toBe(1)
  expect(parseHookOutput('plain output')).toEqual({
    plainText: 'plain output',
  })
  expect(
    parseHookOutput('{"continue":false,"stopReason":"stop"}'),
  ).toEqual({
    json: { continue: false, stopReason: 'stop' },
  })
  expect(parseHttpHookOutput('')).toEqual({ json: {} })

  const [applicationSource, bootstrapSource, hooksSource] = await Promise.all([
    Bun.file(
      new URL('../application/hooks/hookOutputParsing.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./hookOutputParsing.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('hookJSONOutputSchema')
  expect(applicationSource).not.toContain('jsonParse')
  expect(applicationSource).not.toContain('logForDebugging')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/hookOutputParsing.js')
  expect(bootstrapSource).toContain("from '../types/hooks.js'")
  expect(bootstrapSource).toContain("from '../utils/slowOperations.js'")
  expect(hooksSource).toContain("from '../bootstrap/hookOutputParsing.js'")
  expect(hooksSource).not.toContain('function validateHookJson(')
  expect(hooksSource).not.toContain('function parseHookOutput(')
  expect(hooksSource).not.toContain('function parseHttpHookOutput(')
  expect(hooksSource.match(/hookJSONOutputSchema\(\)/g)).toHaveLength(1)
  expect(hooksSource.match(/parseHookOutput\(/g)).toHaveLength(2)
  expect(hooksSource.match(/parseHttpHookOutput\(/g)).toHaveLength(2)
})
