export type BtwSideQuestionResult = {
  response: string | null
}

/** Side effects required by the /btw presentation command. */
export type BtwSideQuestionRuntime<Context = unknown> = Readonly<{
  recordUse(): void
  ask(input: {
    question: string
    context: Context
  }): Promise<BtwSideQuestionResult>
}>
