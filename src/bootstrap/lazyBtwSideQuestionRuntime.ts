import type { BtwSideQuestionRuntime } from '../application/ports/btwSideQuestion.js'
import type { ToolUseContext } from '../Tool.js'

type ProductionModule = {
  btwSideQuestionRuntime: BtwSideQuestionRuntime<ToolUseContext>
}

let productionRuntime: BtwSideQuestionRuntime<ToolUseContext> | undefined

function loadProductionRuntime(): BtwSideQuestionRuntime<ToolUseContext> {
  if (!productionRuntime) {
    /* eslint-disable-next-line @typescript-eslint/no-require-imports */
    productionRuntime = (
      require('./btwSideQuestion.js') as ProductionModule
    ).btwSideQuestionRuntime
  }
  return productionRuntime
}

/** Keep the heavy query and prompt dependencies out of REPL startup. */
export const lazyBtwSideQuestionRuntime: BtwSideQuestionRuntime<ToolUseContext> =
  Object.freeze({
    recordUse() {
      loadProductionRuntime().recordUse()
    },
    ask(input) {
      return loadProductionRuntime().ask(input)
    },
  })
