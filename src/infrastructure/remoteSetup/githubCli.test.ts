import { expect, test } from 'bun:test'
import { getGhAuthStatus, readGithubToken } from './githubCli.js'

test('GitHub CLI status distinguishes installation and authentication', async () => {
  await expect(
    getGhAuthStatus({ which: async () => null }),
  ).resolves.toBe('not_installed')
  await expect(
    getGhAuthStatus({
      which: async () => '/usr/bin/gh',
      exec: async () => ({ exitCode: 1 }),
    }),
  ).resolves.toBe('not_authenticated')
  await expect(
    getGhAuthStatus({
      which: async () => '/usr/bin/gh',
      exec: async () => ({ exitCode: 0 }),
    }),
  ).resolves.toBe('authenticated')
})

test('GitHub CLI token is wrapped before returning from infrastructure', async () => {
  const token = await readGithubToken({
    exec: async () => ({ stdout: ' gh-secret\n' }),
  })

  expect(token?.reveal()).toBe('gh-secret')
  expect(String(token)).toBe('[REDACTED:gh-token]')
  expect(JSON.stringify(token)).toBe('"[REDACTED:gh-token]"')
})

test('empty GitHub CLI output is treated as unauthenticated', async () => {
  await expect(
    readGithubToken({ exec: async () => ({ stdout: '  ' }) }),
  ).resolves.toBeNull()
})
