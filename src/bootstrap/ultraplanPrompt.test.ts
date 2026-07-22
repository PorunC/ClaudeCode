import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import { ultraplanInstructions } from './ultraplanPrompt.js'

test('ultraplan bootstrap exposes the composed prompt and keeps fs out of the command', async () => {
  const source = await readFile(
    new URL('../commands/ultraplan.tsx', import.meta.url),
    'utf8',
  )

  expect(ultraplanInstructions.length).toBeGreaterThan(0)
  expect(source).not.toContain("from 'fs'")
  expect(source).not.toContain('readFileSync')
  expect(source).toContain('ultraplanInstructions')
})
