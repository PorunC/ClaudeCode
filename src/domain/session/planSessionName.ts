const PLAN_SESSION_NAME_TEXT_LIMIT = 1000

/** Keep the goal-first prefix used when deriving a session name from a plan. */
export function getPlanSessionNameText(plan: string): string {
  return plan.slice(0, PLAN_SESSION_NAME_TEXT_LIMIT)
}
