export type InsightsModelQuery = Readonly<{
  run(prompt: string, model: string, maxOutputTokens: number): Promise<string>
}>
