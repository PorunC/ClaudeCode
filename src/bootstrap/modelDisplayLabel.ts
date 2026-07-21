import { formatModelDisplayLabel } from '../presentation/status/modelDisplayLabel.js'
import { loadSettingsModelDisplay } from './settingsModelDisplay.js'

/** Compatibility composition for the former model status utility. */
export function getModelDisplayLabel(mainLoopModel: string | null): string {
  return formatModelDisplayLabel(loadSettingsModelDisplay(mainLoopModel))
}
