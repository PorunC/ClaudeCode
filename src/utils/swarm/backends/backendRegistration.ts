import { logForDebugging } from '../../../utils/debug.js'
import type { PaneBackend } from './types.js'

type PaneBackendClass = new () => PaneBackend

let TmuxBackendClass: PaneBackendClass | null = null
let ITermBackendClass: PaneBackendClass | null = null

export function registerTmuxBackend(backendClass: PaneBackendClass): void {
  TmuxBackendClass = backendClass
}

export function registerITermBackend(backendClass: PaneBackendClass): void {
  logForDebugging(
    `[registry] registerITermBackend called, class=${backendClass?.name || 'undefined'}`,
  )
  ITermBackendClass = backendClass
}

export function createTmuxBackend(): PaneBackend {
  if (!TmuxBackendClass) {
    throw new Error(
      'TmuxBackend not registered. Import TmuxBackend.ts before using the registry.',
    )
  }
  return new TmuxBackendClass()
}

export function createITermBackend(): PaneBackend {
  if (!ITermBackendClass) {
    throw new Error(
      'ITermBackend not registered. Import ITermBackend.ts before using the registry.',
    )
  }
  return new ITermBackendClass()
}
