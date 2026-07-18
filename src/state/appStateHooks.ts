import { c as _c } from 'react/compiler-runtime'
import React, { useContext, useSyncExternalStore } from 'react'
import type { AppState, AppStateStore } from './AppStateStore.js'

export const AppStoreContext = React.createContext<AppStateStore | null>(null)

function useAppStore(): AppStateStore {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const store = useContext(AppStoreContext)
  if (!store) {
    throw new ReferenceError(
      'useAppState/useSetAppState cannot be called outside of an <AppStateProvider />',
    )
  }
  return store
}

/** Subscribe to a slice of AppState using referential equality. */
export function useAppState<T>(selector: (state: AppState) => T): T {
  const $ = _c(3)
  const store = useAppStore()
  let t0
  if ($[0] !== selector || $[1] !== store) {
    t0 = () => {
      const state = store.getState()
      const selected = selector(state)
      if (false && state === selected) {
        throw new Error(
          `Your selector in \`useAppState(${selector.toString()})\` returned the original state, which is not allowed. You must instead return a property for optimised rendering.`,
        )
      }
      return selected
    }
    $[0] = selector
    $[1] = store
    $[2] = t0
  } else {
    t0 = $[2]
  }
  const get = t0
  return useSyncExternalStore(store.subscribe, get, get)
}

/** Return the stable AppState updater without subscribing to state. */
export function useSetAppState(): AppStateStore['setState'] {
  return useAppStore().setState
}

/** Return the store directly for non-React integrations. */
export function useAppStateStore(): AppStateStore {
  return useAppStore()
}

const NOOP_SUBSCRIBE = () => () => {}

/** Read a state slice without requiring an AppStateProvider. */
export function useAppStateMaybeOutsideOfProvider<T>(
  selector: (state: AppState) => T,
): T | undefined {
  const $ = _c(3)
  const store = useContext(AppStoreContext)
  let t0
  if ($[0] !== selector || $[1] !== store) {
    t0 = () => (store ? selector(store.getState()) : undefined)
    $[0] = selector
    $[1] = store
    $[2] = t0
  } else {
    t0 = $[2]
  }
  return useSyncExternalStore(store ? store.subscribe : NOOP_SUBSCRIBE, t0)
}
