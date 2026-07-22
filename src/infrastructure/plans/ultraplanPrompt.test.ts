import { expect, test } from 'bun:test'
import {
  getBundledUltraplanInstructions,
  loadUltraplanInstructions,
} from './ultraplanPrompt.js'

test('ultraplan prompt loader uses the bundled resource by default', () => {
  const bundled = getBundledUltraplanInstructions()
  expect(bundled.length).toBeGreaterThan(0)
  expect(
    bundled.includes('<system-reminder>') ||
      bundled.includes('Ultraplan is unavailable'),
  ).toBe(true)
  expect(
    loadUltraplanInstructions('bundled', {
      userType: 'external',
      promptFile: '/tmp/override.txt',
      readFile: () => 'override',
    }),
  ).toBe('bundled')
})

test('ant prompt override is read and trimmed only when explicitly enabled', () => {
  const reads: string[] = []
  const result = loadUltraplanInstructions('bundled', {
    userType: 'ant',
    promptFile: '/tmp/override.txt',
    readFile: path => {
      reads.push(path)
      return 'override\n\n'
    },
  })

  expect(result).toBe('override')
  expect(reads).toEqual(['/tmp/override.txt'])
})
