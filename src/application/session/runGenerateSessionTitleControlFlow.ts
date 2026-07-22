import type { GenerateAndPersistSessionTitleUseCase } from './generateAndPersistSessionTitle.js'

export type GenerateSessionTitleControlInput = Readonly<{
  description: string
  persist: boolean
}>

export type GenerateSessionTitleControlResponder = Readonly<{
  sendSuccess(title: string | null): void
  sendError(error: unknown): void
}>

export type GenerateSessionTitleControlDependencies = Readonly<{
  getActiveSignal(): AbortSignal | undefined
  createSignal(): AbortSignal
  generateSessionTitle: GenerateAndPersistSessionTitleUseCase
}>

export type GenerateSessionTitleControlFlow = (
  input: GenerateSessionTitleControlInput,
  responder: GenerateSessionTitleControlResponder,
) => Promise<void>

/** Compose non-blocking SDK title generation over cancellation and response ports. */
export function createGenerateSessionTitleControlFlow(
  dependencies: GenerateSessionTitleControlDependencies,
): GenerateSessionTitleControlFlow {
  return (input, responder) => {
    const activeSignal = dependencies.getActiveSignal()
    const signal =
      activeSignal && !activeSignal.aborted
        ? activeSignal
        : dependencies.createSignal()

    return (async () => {
      try {
        const title = await dependencies.generateSessionTitle({
          description: input.description,
          persist: input.persist,
          signal,
        })
        responder.sendSuccess(title)
      } catch (error) {
        responder.sendError(error)
      }
    })()
  }
}
