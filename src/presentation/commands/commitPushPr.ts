import {
  COMMIT_PUSH_PR_ALLOWED_TOOLS,
  type CommitPushPrCommandUseCase,
  type CommitPushPrPromptInput,
} from '../../application/commands/commitPushPrCommand.js'
import type { ToolUseContext } from '../../Tool.js'
import type { Command } from '../../types/command.js'

export function buildCommitPushPrPrompt(
  {
    defaultBranch,
    commitAttribution,
    prAttribution,
    safeUser,
    username,
    identityMode,
    identityInstructions,
  }: CommitPushPrPromptInput,
  additionalInstructions?: string,
): string {
  const undercover = identityMode === 'undercover'
  const prefix = undercover ? identityInstructions + '\n' : ''
  const reviewerArg = undercover
    ? ''
    : ' and `--reviewer anthropics/claude-code`'
  const addReviewerArg = undercover
    ? ''
    : ' (and add `--add-reviewer anthropics/claude-code`)'
  const changelogSection = undercover
    ? ''
    : `

## Changelog
<!-- CHANGELOG:START -->
[If this PR contains user-facing changes, add a changelog entry here. Otherwise, remove this section.]
<!-- CHANGELOG:END -->`
  const slackStep = undercover
    ? ''
    : `

5. After creating/updating the PR, check if the user's CLAUDE.md mentions posting to Slack channels. If it does, use ToolSearch to search for "slack send message" tools. If ToolSearch finds a Slack tool, ask the user if they'd like you to post the PR URL to the relevant Slack channel. Only post if the user confirms. If ToolSearch returns no results or errors, skip this step silently—do not mention the failure, do not attempt workarounds, and do not try alternative approaches.`

  let prompt = `${prefix}## Context

- \`SAFEUSER\`: ${safeUser}
- \`whoami\`: ${username}
- \`git status\`: !\`git status\`
- \`git diff HEAD\`: !\`git diff HEAD\`
- \`git branch --show-current\`: !\`git branch --show-current\`
- \`git diff ${defaultBranch}...HEAD\`: !\`git diff ${defaultBranch}...HEAD\`
- \`gh pr view --json number 2>/dev/null || true\`: !\`gh pr view --json number 2>/dev/null || true\`

## Git Safety Protocol

- NEVER update the git config
- NEVER run destructive/irreversible git commands (like push --force, hard reset, etc) unless the user explicitly requests them
- NEVER skip hooks (--no-verify, --no-gpg-sign, etc) unless the user explicitly requests it
- NEVER run force push to main/master, warn the user if they request it
- Do not commit files that likely contain secrets (.env, credentials.json, etc)
- Never use git commands with the -i flag (like git rebase -i or git add -i) since they require interactive input which is not supported

## Your task

Analyze all changes that will be included in the pull request, making sure to look at all relevant commits (NOT just the latest commit, but ALL commits that will be included in the pull request from the git diff ${defaultBranch}...HEAD output above).

Based on the above changes:
1. Create a new branch if on ${defaultBranch} (use SAFEUSER from context above for the branch name prefix, falling back to whoami if SAFEUSER is empty, e.g., \`username/feature-name\`)
2. Create a single commit with an appropriate message using heredoc syntax${commitAttribution ? `, ending with the attribution text shown in the example below` : ''}:
\`\`\`
git commit -m "$(cat <<'EOF'
Commit message here.${commitAttribution ? `\n\n${commitAttribution}` : ''}
EOF
)"
\`\`\`
3. Push the branch to origin
4. If a PR already exists for this branch (check the gh pr view output above), update the PR title and body using \`gh pr edit\` to reflect the current diff${addReviewerArg}. Otherwise, create a pull request using \`gh pr create\` with heredoc syntax for the body${reviewerArg}.
   - IMPORTANT: Keep PR titles short (under 70 characters). Use the body for details.
\`\`\`
gh pr create --title "Short, descriptive title" --body "$(cat <<'EOF'
## Summary
<1-3 bullet points>

## Test plan
[Bulleted markdown checklist of TODOs for testing the pull request...]${changelogSection}${prAttribution ? `\n\n${prAttribution}` : ''}
EOF
)"
\`\`\`

You have the capability to call multiple tools in a single response. You MUST do all of the above in a single message.${slackStep}

Return the PR URL when you're done, so the user can see it.`

  if (additionalInstructions) {
    prompt += `\n\n## Additional instructions from user\n\n${additionalInstructions}`
  }
  return prompt
}

/** Construct `/commit-push-pr` around its injected application workflow. */
export function createCommitPushPrCommand(
  useCase: CommitPushPrCommandUseCase<ToolUseContext>,
) {
  return {
    type: 'prompt',
    name: 'commit-push-pr',
    description: 'Commit, push, and open a PR',
    allowedTools: COMMIT_PUSH_PR_ALLOWED_TOOLS,
    get contentLength() {
      return useCase.getContentLength(buildCommitPushPrPrompt)
    },
    progressMessage: 'creating commit and PR',
    source: 'builtin',
    async getPromptForCommand(args, context) {
      const finalContent = await useCase.execute(
        context,
        args?.trim(),
        buildCommitPushPrPrompt,
      )
      return [{ type: 'text', text: finalContent }]
    },
  } satisfies Command
}
