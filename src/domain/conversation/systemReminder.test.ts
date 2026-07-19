import { describe, expect, test } from 'bun:test'
import {
  ensureSystemReminderWrap,
  type SystemReminderMessage,
  wrapInSystemReminder,
  wrapMessagesInSystemReminder,
} from './systemReminder.js'

type TestMessage = SystemReminderMessage & {
  id: string
}

function message(
  id: string,
  content: SystemReminderMessage['message']['content'],
): TestMessage {
  return {
    id,
    message: { role: 'user', content },
  }
}

describe('system reminder domain rules', () => {
  test('uses the established wrapper including boundary newlines', () => {
    expect(wrapInSystemReminder('context')).toBe(
      '<system-reminder>\ncontext\n</system-reminder>',
    )
    expect(wrapInSystemReminder('')).toBe(
      '<system-reminder>\n\n</system-reminder>',
    )
  })

  test('wraps string messages without mutating the source', () => {
    const source = message('one', 'context')
    const input = [source]
    const wrapped = wrapMessagesInSystemReminder(input)

    expect(wrapped).not.toBe(input)
    expect(wrapped[0]).not.toBe(source)
    expect(wrapped[0]!.message).not.toBe(source.message)
    expect(wrapped[0]!.message.content).toBe(
      '<system-reminder>\ncontext\n</system-reminder>',
    )
    expect(source.message.content).toBe('context')
  })

  test('keeps the public batch wrapper intentionally non-idempotent', () => {
    const once = wrapMessagesInSystemReminder([message('one', 'context')])
    const twice = wrapMessagesInSystemReminder(once)

    expect(twice[0]!.message.content).toBe(
      '<system-reminder>\n' +
        '<system-reminder>\ncontext\n</system-reminder>\n' +
        '</system-reminder>',
    )
  })

  test('wraps text blocks while preserving non-text identities', () => {
    const text = { type: 'text', text: 'context', citations: [] }
    const image = {
      type: 'image',
      source: { type: 'base64', data: 'image' },
    }
    const source = message('blocks', [text, image])
    const wrapped = wrapMessagesInSystemReminder([source])
    const content = wrapped[0]!.message.content as Array<{
      type: string
      text?: string
    }>

    expect(wrapped[0]).not.toBe(source)
    expect(content).not.toBe(source.message.content)
    expect(content[0]).not.toBe(text)
    expect(content[0]!.text).toBe(
      '<system-reminder>\ncontext\n</system-reminder>',
    )
    expect(content[1]).toBe(image)
  })

  test('still clones array messages that contain no text', () => {
    const image = {
      type: 'image',
      source: { type: 'base64', data: 'image' },
    }
    const source = message('image', [image])
    const wrapped = wrapMessagesInSystemReminder([source])

    expect(wrapped[0]).not.toBe(source)
    expect(wrapped[0]!.message.content).not.toBe(source.message.content)
    expect((wrapped[0]!.message.content as unknown[])[0]).toBe(image)
  })

  test('ensures string wrappers idempotently', () => {
    const source = message('plain', 'context')
    const wrapped = ensureSystemReminderWrap(source)

    expect(wrapped).not.toBe(source)
    expect(ensureSystemReminderWrap(wrapped)).toBe(wrapped)

    const existing = message(
      'existing',
      '<system-reminder>\ncontext\n</system-reminder>',
    )
    expect(ensureSystemReminderWrap(existing)).toBe(existing)
  })

  test('ensures only missing array wrappers and then preserves identity', () => {
    const existing = {
      type: 'text',
      text: '<system-reminder>\nexisting\n</system-reminder>',
    }
    const missing = { type: 'text', text: 'missing' }
    const image = { type: 'image', source: { type: 'base64', data: 'image' } }
    const source = message('mixed', [existing, missing, image])
    const wrapped = ensureSystemReminderWrap(source)
    const content = wrapped.message.content as Array<{
      type: string
      text?: string
    }>

    expect(wrapped).not.toBe(source)
    expect(content[0]).toBe(existing)
    expect(content[1]).not.toBe(missing)
    expect(content[1]!.text).toBe(
      '<system-reminder>\nmissing\n</system-reminder>',
    )
    expect(content[2]).toBe(image)
    expect(ensureSystemReminderWrap(wrapped)).toBe(wrapped)
  })

  test('preserves identity when array content needs no changes', () => {
    const existing = message('existing', [
      {
        type: 'text',
        text: '<system-reminder>\ncontext\n</system-reminder>',
      },
      { type: 'image', source: { type: 'base64', data: 'image' } },
    ])

    expect(ensureSystemReminderWrap(existing)).toBe(existing)
  })

  test('preserves legacy facade identities', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.wrapInSystemReminder).toBe(wrapInSystemReminder)
    expect(legacy.wrapMessagesInSystemReminder).toBe(
      wrapMessagesInSystemReminder,
    )
  })
})
