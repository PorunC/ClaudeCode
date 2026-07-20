import { describe, expect, test } from 'bun:test'
import chalk from 'chalk'
import { isValidElement } from 'react'
import { PassThrough } from 'stream'
import type { SessionTagUseCase } from '../../application/session/toggleSessionTag.js'
import { renderSync } from '../../ink/root.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import { runTagCommand } from './tag.js'

const unusedTagSession: SessionTagUseCase = {
  toggle: async () => {
    throw new Error('tag mutation should not run while constructing UI')
  },
  confirmRemoval: async () => {},
  cancelRemoval: () => {},
}

function flushEffects(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve))
}

describe('tag command presentation', () => {
  test('renders help for missing and established help arguments', async () => {
    const onDone: LocalJSXCommandOnDone = () => {}

    for (const args of [undefined, '', '  --help  ', ' -h ']) {
      const result = await runTagCommand(unusedTagSession, onDone, args)
      expect(isValidElement(result)).toBe(true)
    }
  })

  test('trims the tag argument and injects the Application use case', async () => {
    const onDone: LocalJSXCommandOnDone = () => {}
    const result = await runTagCommand(
      unusedTagSession,
      onDone,
      '  review  ',
    )

    expect(isValidElement(result)).toBe(true)
    if (!isValidElement(result)) throw new Error('expected tag interaction')
    expect(result.props).toMatchObject({
      tagName: 'review',
      onDone,
      tagSession: unusedTagSession,
    })
  })

  test('maps a rendered tag mutation result to established output', async () => {
    const events: unknown[] = []
    const tagSession: SessionTagUseCase = {
      toggle: async tagName => {
        events.push(['toggle', tagName])
        return { kind: 'tagged', tag: 'review' }
      },
      confirmRemoval: async () => {},
      cancelRemoval: () => {},
    }
    const onDone: LocalJSXCommandOnDone = (message, options) => {
      events.push(['done', message, options])
    }
    const element = await runTagCommand(tagSession, onDone, 'review')
    if (!isValidElement(element)) throw new Error('expected tag interaction')

    const output = new PassThrough()
    const instance = renderSync(element, {
      stdout: output as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    })

    try {
      await flushEffects()
      expect(events).toEqual([
        ['toggle', 'review'],
        [
          'done',
          `Tagged session with ${chalk.cyan('#review')}`,
          { display: 'system' },
        ],
      ])
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })
})
