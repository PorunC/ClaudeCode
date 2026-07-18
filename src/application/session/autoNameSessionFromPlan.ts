import { getPlanSessionNameText } from '../../domain/session/planSessionName.js'
import type { SessionNamePersistenceTarget } from './sessionNamePersistence.js'

export type AutoNameSessionFromPlanInput = {
  plan: string
  isClearContext: boolean
  setDisplayedName(name: string): void
}

export type AutoNameSessionFromPlanDependencies = {
  isAutoNamingEnabled(): boolean
  hasCurrentTitle(): boolean
  generateName(planText: string): Promise<string | null>
  getPersistenceTarget(): SessionNamePersistenceTarget
  persistCustomTitle(
    target: SessionNamePersistenceTarget,
    name: string,
  ): Promise<void>
  persistAgentName(
    target: SessionNamePersistenceTarget,
    name: string,
  ): Promise<void>
  reportFailure(error: unknown): void
}

export type AutoNameSessionFromPlanUseCase = (
  input: AutoNameSessionFromPlanInput,
) => void

/** Auto-name an accepted plan while resolving the post-clear session lazily. */
export function autoNameSessionFromPlan(
  dependencies: AutoNameSessionFromPlanDependencies,
  input: AutoNameSessionFromPlanInput,
): void {
  if (!dependencies.isAutoNamingEnabled()) return

  // A clear-context acceptance abandons the titled planning session, so only
  // keep-context paths consult its title before generation.
  if (!input.isClearContext && dependencies.hasCurrentTitle()) return

  void dependencies
    .generateName(getPlanSessionNameText(input.plan))
    .then(async name => {
      // Resolve title and persistence target after generation: clear-context
      // may have switched to the new execution session in the meantime.
      if (!name || dependencies.hasCurrentTitle()) return

      const target = dependencies.getPersistenceTarget()
      await dependencies.persistCustomTitle(target, name)
      await dependencies.persistAgentName(target, name)
      input.setDisplayedName(name)
    })
    .catch(dependencies.reportFailure)
}
