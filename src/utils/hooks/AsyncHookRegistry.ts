/** Compatibility facade for the Bootstrap-owned async Hook registry. */
export type {
  AsyncHookResponse,
  PendingAsyncHook,
} from '../../bootstrap/asyncHookRegistry.js'
export {
  checkForAsyncHookResponses,
  clearAllAsyncHooks,
  finalizePendingAsyncHooks,
  getPendingAsyncHooks,
  registerPendingAsyncHook,
  removeDeliveredAsyncHooks,
} from '../../bootstrap/asyncHookRegistry.js'
