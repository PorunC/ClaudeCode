import {
  getBundledUltraplanInstructions,
  loadUltraplanInstructions,
} from '../infrastructure/plans/ultraplanPrompt.js'

/** Eagerly compose the prompt so ant-only override failures remain startup failures. */
export const ultraplanInstructions = loadUltraplanInstructions(
  getBundledUltraplanInstructions(),
)
