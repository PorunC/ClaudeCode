import type { HooksConfigCommandRuntime } from '../application/ports/hooksConfigCommand.js'

type ProductionModule = {
  hooksConfigCommandRuntime: HooksConfigCommandRuntime<any>
}

let productionRuntime: HooksConfigCommandRuntime<any> | undefined

function loadProductionRuntime(): HooksConfigCommandRuntime<any> {
  if (!productionRuntime) {
    /* eslint-disable-next-line @typescript-eslint/no-require-imports */
    productionRuntime = (
      require('./hooksConfigCommand.js') as ProductionModule
    ).hooksConfigCommandRuntime
  }
  return productionRuntime
}

/** Keep the tool registry out of REPL startup until /hooks is opened. */
export const lazyHooksConfigCommandRuntime: HooksConfigCommandRuntime<any> =
  Object.freeze({
    recordOpen() {
      loadProductionRuntime().recordOpen()
    },
    listToolNames(permissionContext) {
      return loadProductionRuntime().listToolNames(permissionContext)
    },
  })
