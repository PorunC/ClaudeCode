import { readFileSync } from 'fs'

export type UltraplanPromptLoaderDependencies = Readonly<{
  readFile(path: string): string
  promptFile?: string
  userType: 'ant' | 'external'
}>

const defaultDependencies: UltraplanPromptLoaderDependencies = {
  readFile: path => readFileSync(path, 'utf8'),
  promptFile: process.env.ULTRAPLAN_PROMPT_FILE,
  userType: "external" === 'ant' ? 'ant' : 'external',
}

/** Resolve the bundled prompt asset without exposing the loader to presentation. */
export function getBundledUltraplanInstructions(): string {
  // Bun inlines .txt as a string; the test runner wraps it as { default }.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const rawPrompt = require('../../utils/ultraplan/prompt.txt')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return (typeof rawPrompt === 'string' ? rawPrompt : rawPrompt.default).trimEnd()
}

/**
 * Apply the ant-only development prompt override. Callers invoke this during
 * bootstrap so the historical eager read and startup failure behavior remain.
 */
export function loadUltraplanInstructions(
  bundledInstructions: string,
  overrides: Partial<UltraplanPromptLoaderDependencies> = {},
): string {
  const dependencies = { ...defaultDependencies, ...overrides }
  if (dependencies.userType !== 'ant' || !dependencies.promptFile) {
    return bundledInstructions
  }
  return dependencies.readFile(dependencies.promptFile).trimEnd()
}
