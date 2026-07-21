import memoize from 'lodash-es/memoize.js'
import {
  isJetBrainsIde,
  isVSCodeIde,
  type IdeType,
} from '../domain/ide/identity.js'
import { env } from '../utils/env.js'
import { envDynamic } from '../utils/envDynamic.js'

export type IdeTerminalDependencies = Readonly<{
  getStaticTerminal(): string | null
  getDynamicTerminal(): string | null
  getForceCodeTerminal(): string | undefined
}>

export type IdeTerminalRuntime = Readonly<{
  isSupportedVSCodeTerminal(): boolean
  isSupportedJetBrainsTerminal(): boolean
  isSupportedTerminal(): boolean
  getTerminalIdeType(): IdeType | null
}>

export function createIdeTerminalRuntime(
  dependencies: IdeTerminalDependencies,
): IdeTerminalRuntime {
  const isSupportedVSCodeTerminal = memoize(() =>
    isVSCodeIde(dependencies.getStaticTerminal() as IdeType),
  )
  const isSupportedJetBrainsTerminal = memoize(() =>
    isJetBrainsIde(dependencies.getDynamicTerminal() as IdeType),
  )
  const isSupportedTerminal = memoize(() =>
    Boolean(
      isSupportedVSCodeTerminal() ||
        isSupportedJetBrainsTerminal() ||
        dependencies.getForceCodeTerminal(),
    ),
  )

  function getTerminalIdeType(): IdeType | null {
    if (!isSupportedTerminal()) return null
    return dependencies.getStaticTerminal() as IdeType
  }

  return {
    isSupportedVSCodeTerminal,
    isSupportedJetBrainsTerminal,
    isSupportedTerminal,
    getTerminalIdeType,
  }
}

const productionRuntime = createIdeTerminalRuntime({
  getStaticTerminal: () => env.terminal,
  getDynamicTerminal: () => envDynamic.terminal,
  getForceCodeTerminal: () => process.env.FORCE_CODE_TERMINAL,
})

export const isSupportedVSCodeTerminal =
  productionRuntime.isSupportedVSCodeTerminal
export const isSupportedJetBrainsTerminal =
  productionRuntime.isSupportedJetBrainsTerminal
export const isSupportedTerminal = productionRuntime.isSupportedTerminal
export const getTerminalIdeType = productionRuntime.getTerminalIdeType
