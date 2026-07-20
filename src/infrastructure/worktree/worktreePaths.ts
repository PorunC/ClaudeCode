import { join } from 'path'

// Nested slugs must map to one branch segment and one directory entry. Keeping
// `/` would create Git ref D/F conflicts and could nest one linked worktree
// inside another. `+` cannot occur in a validated slug, so this is injective.
function flattenWorktreeSlug(slug: string): string {
  return slug.replaceAll('/', '+')
}

export function worktreesDir(repoRoot: string): string {
  return join(repoRoot, '.claude', 'worktrees')
}

export function worktreeBranchName(slug: string): string {
  return `worktree-${flattenWorktreeSlug(slug)}`
}

export function worktreePathFor(repoRoot: string, slug: string): string {
  return join(worktreesDir(repoRoot), flattenWorktreeSlug(slug))
}
