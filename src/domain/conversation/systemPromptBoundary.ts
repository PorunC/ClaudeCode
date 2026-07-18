/**
 * Boundary marker separating static, cross-org cacheable prompt content from
 * dynamic user and session content. Do not change or reorder this marker
 * without updating splitSysPromptPrefix and provider prompt block building.
 */
export const SYSTEM_PROMPT_DYNAMIC_BOUNDARY =
  '__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__'
