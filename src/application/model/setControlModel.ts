import {
  classifyBridgeModelSelection,
  classifySdkControlModelSelection,
  type BridgeModelSelection,
  type ModelValueSelection,
} from '../../domain/model/controlSelection.js'

export type SetControlModelDependencies = Readonly<{
  getDefaultModel(): string
  setActiveUserSpecifiedModel(model: string | undefined): void
  setModelOverride(model: string | undefined): void
  notifySessionModelChanged(model: string): void
  injectModelSwitchBreadcrumbs(modelArgument: string, model: string): void
}>

export type SetControlModelUseCases = Readonly<{
  setSdkControlModel(requestedModel: string | undefined): void
  setBridgeModel(requestedModel: string | undefined): void
}>

/** Compose SDK and bridge model control semantics over explicit state ports. */
export function createSetControlModelUseCases(
  dependencies: SetControlModelDependencies,
): SetControlModelUseCases {
  const resolveModelValue = (selection: ModelValueSelection): string =>
    selection.type === 'default'
      ? dependencies.getDefaultModel()
      : selection.model

  const resolveBridgeModel = (
    selection: BridgeModelSelection,
  ): string | undefined =>
    selection.type === 'clear' ? undefined : resolveModelValue(selection)

  const applyModel = (model: string | undefined): void => {
    dependencies.setActiveUserSpecifiedModel(model)
    dependencies.setModelOverride(model)
  }

  return {
    setSdkControlModel(requestedModel) {
      const { modelArgument, selection } =
        classifySdkControlModelSelection(requestedModel)
      const model = resolveModelValue(selection)
      applyModel(model)
      dependencies.notifySessionModelChanged(model)
      dependencies.injectModelSwitchBreadcrumbs(modelArgument, model)
    },
    setBridgeModel(requestedModel) {
      applyModel(
        resolveBridgeModel(classifyBridgeModelSelection(requestedModel)),
      )
    },
  }
}
