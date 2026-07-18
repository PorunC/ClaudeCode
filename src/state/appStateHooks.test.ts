import { describe, expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import { renderSync } from '../ink/root.js'
import type { AppState } from './AppStateStore.js'
import * as facade from './AppState.js'
import * as hooks from './appStateHooks.js'
import { createStore } from './store.js'

describe('AppState hook compatibility facade', () => {
  test('preserves context and hook identities', () => {
    expect(facade.AppStoreContext).toBe(hooks.AppStoreContext)
    expect(facade.useAppState).toBe(hooks.useAppState)
    expect(facade.useSetAppState).toBe(hooks.useSetAppState)
    expect(facade.useAppStateStore).toBe(hooks.useAppStateStore)
    expect(facade.useAppStateMaybeOutsideOfProvider).toBe(
      hooks.useAppStateMaybeOutsideOfProvider,
    )
  })

  test('reads and subscribes through the extracted context', async () => {
    const values: boolean[] = []
    const store = createStore({ verbose: false } as AppState)
    const stdout = new PassThrough() as PassThrough & {
      columns: number
      rows: number
    }
    stdout.columns = 80
    stdout.rows = 24

    function Reader(): null {
      values.push(hooks.useAppState(state => state.verbose))
      return null
    }

    const instance = renderSync(
      React.createElement(
        hooks.AppStoreContext.Provider,
        { value: store },
        React.createElement(Reader),
      ),
      {
        stdout: stdout as unknown as NodeJS.WriteStream,
        stdin: process.stdin,
        stderr: process.stderr,
        exitOnCtrlC: false,
        patchConsole: false,
      },
    )

    try {
      expect(values.at(-1)).toBe(false)
      store.setState(state => ({ ...state, verbose: true }))
      await new Promise(resolve => setImmediate(resolve))
      expect(values.at(-1)).toBe(true)
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })
})
