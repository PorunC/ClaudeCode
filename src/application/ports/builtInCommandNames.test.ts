import { describe, expect, test } from 'bun:test'
import {
  isBuiltInCommandName,
  resetBuiltInCommandNameProvider,
  setBuiltInCommandNameProvider,
} from './builtInCommandNames.js'

describe('built-in command name port', () => {
  test('delegates name checks to the composed provider', () => {
    setBuiltInCommandNameProvider(name => name === 'clear')

    expect(isBuiltInCommandName('clear')).toBe(true)
    expect(isBuiltInCommandName('custom')).toBe(false)

    resetBuiltInCommandNameProvider()
    expect(isBuiltInCommandName('clear')).toBe(false)
  })
})
