import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { Text } from '../../ink.js'
import { runLogoutCommand } from './logout.js'

test('logout presentation waits for the use case and returns existing JSX', async () => {
  const events: string[] = []
  const result = await runLogoutCommand(async () => {
    events.push('logout')
  })

  expect(events).toEqual(['logout'])
  expect(isValidElement(result)).toBe(true)
  if (!isValidElement<{ children: string }>(result)) {
    throw new Error('expected logout confirmation element')
  }
  expect(result.type).toBe(Text)
  expect(result.props.children).toBe(
    'Successfully logged out from your Anthropic account.',
  )
})
