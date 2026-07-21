import {
  createLoadSandboxStatusUseCase,
  type LoadSandboxStatus,
} from '../application/status/loadSandboxStatus.js'
import { isSandboxingEnabled } from '../infrastructure/status/sandboxStatus.js'

const loadAvailableSandboxStatus = createLoadSandboxStatusUseCase({
  isSandboxingEnabled,
})

/** Preserve the compile-time ant-only Settings sandbox status gate. */
export const loadSettingsSandboxStatus: LoadSandboxStatus = () => {
  if ("external" !== 'ant') return null
  return loadAvailableSandboxStatus()
}
